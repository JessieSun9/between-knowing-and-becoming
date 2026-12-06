"""Make the perforated plate layout from all five LAS point clouds."""

import csv
import sys

import laspy
import numpy as np

# This order is the order used by the five camera columns on the website.
SCANS = [
    ('Exterior', 'NLS [Exterior].las'),
    ('Voids', 'NLS [Voids].las'),
    ('Reading Room', 'Reading Room.las'),
    ('Stacks', 'Stacks Aligned.las'),
    ('Staircase', 'Staircase.las'),
]
CHUNK_SIZE = 1_000_000

# The layout leaves 20 mm around the plate, 5 mm between regions and 15 mm
# at the top for labels. A square grid cell is 2.8 mm on the finished plate.
PLATE_WIDTH, PLATE_HEIGHT = 320, 200
MARGIN, GAP, LABEL_SPACE = 20, 5, 15
SECTION_WIDTH = (PLATE_WIDTH - 2 * MARGIN - (len(SCANS) - 1) * GAP) / len(SCANS)
SECTION_HEIGHT = PLATE_HEIGHT - 2 * MARGIN - LABEL_SPACE
GRID_SIZE = 2.8

def plate_grid(header):
    """Set an XY grid that fits one plate region without stretching the scan."""
    xmin, ymin = header.mins[:2]
    xmax, ymax = header.maxs[:2]
    width = xmax - xmin
    height = ymax - ymin
    if width <= 0 or height <= 0:
        raise ValueError('The scan must have positive X and Y dimensions.')
    scale = min((SECTION_WIDTH - GRID_SIZE) / width,
                (SECTION_HEIGHT - GRID_SIZE) / height)
    # Round up to cover the edges of the scaled scan. Array rows are Y,
    # columns are X, just as for the two-dimensional arrays in Week 2.
    columns = max(1, int(np.ceil(width * scale / GRID_SIZE)))
    rows = max(1, int(np.ceil(height * scale / GRID_SIZE)))
    return xmin, ymin, scale, np.zeros((rows, columns), dtype=np.int64)

def count_grid_cells(result, x, y, xmin, ymin, scale):
    """Give every point one XY cell, including points at different heights."""
    rows, columns = result.shape
    column = np.floor((x - xmin) * scale / GRID_SIZE).astype(np.int64)
    row = np.floor((y - ymin) * scale / GRID_SIZE).astype(np.int64)
    column = np.clip(column, 0, columns - 1)
    row = np.clip(row, 0, rows - 1)
    # Turn each row/column pair into one integer index. bincount is the array
    # equivalent of adding one per point in a for loop, so it is faster on LAS.
    cell = row * columns + column
    count_per_cell = np.bincount(cell, minlength=rows * columns)
    result += count_per_cell.reshape(rows, columns)

def hole_positions(index, counts, scale):
    """Put one hole at the centre of every occupied XY cell."""
    grid_rows, grid_columns = counts.shape
    region_x = MARGIN + index * (SECTION_WIDTH + GAP)
    offset_x = region_x + (SECTION_WIDTH - grid_columns * GRID_SIZE) / 2
    offset_y = MARGIN + (SECTION_HEIGHT - grid_rows * GRID_SIZE) / 2
    row, column = np.nonzero(counts)
    x = offset_x + (column + 0.5) * GRID_SIZE
    y = offset_y + (row + 0.5) * GRID_SIZE
    occupied_counts = counts[row, column]
    # The scans have different scale factors on the plate. Convert the cell
    # area back to scan coordinates before comparing point densities.
    area = (GRID_SIZE / scale) ** 2
    density = occupied_counts / area
    return x, y, occupied_counts, density

def plate_diameters(values, low, middle, high):
    # A global scale gives all five regions the same density-to-size rule.
    # Logarithms compress extreme counts. The 5th, 50th and 95th percentiles
    # map to diameters of 1.0, 1.5 and 2.0 mm. Values outside that range clamp.
    if high - low < 1e-12:
        return np.full(len(values), 1.5)
    if low < middle < high:
        return np.interp(values, [low, middle, high], [1.0, 1.5, 2.0])
    return np.interp(values, [low, high], [1.0, 2.0])

def write_plate(table_path, sections):
    all_log_densities = []
    for section in sections:
        all_log_densities.append(np.log1p(section['density']))
    low, middle, high = np.percentile(np.concatenate(all_log_densities), [5, 50, 95])
    with open(table_path, 'w', newline='', encoding='utf-8') as output:
        writer = csv.writer(output)
        writer.writerow(['space', 'x_mm', 'y_mm', 'point_count', 'scan_point_density',
                         'diameter_mm'])
        for section in sections:
            diameters = plate_diameters(np.log1p(section['density']), low, middle, high)
            for i in range(len(diameters)):
                writer.writerow([section['name'], section['x'][i], section['y'][i],
                                 section['counts'][i], section['density'][i], diameters[i]])

def build_plate(scan_folder, output_file):
    sections = []
    for index, (name, filename) in enumerate(SCANS):
        with laspy.open(scan_folder + '/' + filename) as scan:
            xmin, ymin, scale, counts = plate_grid(scan.header)
            # Read all points in batches. Each X and Y pair contributes to
            # the grid once, whatever the height of the original point.
            for batch in scan.chunk_iterator(CHUNK_SIZE):
                count_grid_cells(counts, np.asarray(batch.x), np.asarray(batch.y),
                                 xmin, ymin, scale)
            if counts.sum() != scan.header.point_count:
                raise ValueError('Point count does not match the LAS header.')
        x, y, occupied_counts, density = hole_positions(index, counts, scale)
        sections.append({'name': name, 'x': x, 'y': y, 'counts': occupied_counts, 'density': density})
    write_plate(output_file, sections)

if __name__ == '__main__':
    if len(sys.argv) != 3:
        raise SystemExit('Usage: python3 build_plate_layout.py LAS_FOLDER OUTPUT_CSV')
    build_plate(sys.argv[1], sys.argv[2])
