"""Count catalogue subjects and write the table used in the report."""

import csv
import glob
import sys

from theme_tools import empty_theme_counts, matching_themes, read_field

def record_count(row):
    # A result row contains a label at index 0 and a count at index 1.
    return row[1]

def analyse_catalogue(catalogue_folder, output_file):
    files = sorted(glob.glob(catalogue_folder + '/*.txt'))
    counts = empty_theme_counts()
    records = 0
    records_with_subject = 0
    # Read one line at a time. Each line is a catalogue record, so the
    # multi-gigabyte dataset never needs to be loaded into memory at once.
    for filename in files:
        with open(filename, encoding='utf-8-sig', errors='replace') as source:
            for record in source:
                records = records + 1
                subject = read_field(record, 'Subject')
                # Blank headings are counted in the dataset size. Their lack
                # of a match tells us about the metadata, not the book itself.
                if subject != '':
                    records_with_subject = records_with_subject + 1
                    for theme in matching_themes(subject):
                        counts[theme] = counts[theme] + 1

    if records == 0:
        raise ValueError('No catalogue records found. Use the extracted Alma_txt folder.')

    rows = []
    for theme in counts:
        rows.append([theme, counts[theme]])
    rows.sort(key=record_count, reverse=True)
    rows.append(['Records with any Subject value', records_with_subject])
    rows.append(['Records without a Subject value', records - records_with_subject])

    # Divide by ALL records, including those with no subject heading. Since
    # themes overlap, the theme percentages are not parts of a single pie.
    with open(output_file, 'w', newline='', encoding='utf-8') as destination:
        writer = csv.writer(destination)
        writer.writerow(['theme', 'matching_records', 'percent_of_all_records'])
        for label, count in rows:
            percentage = 100 * count / records
            writer.writerow([label, count, f'{percentage:.2f}'])
    print('Catalogue records:', records)
    print('Records with subject headings:', records_with_subject)

if __name__ == '__main__':
    # Command-line inputs give the folder to read and the CSV path to write.
    if len(sys.argv) != 3:
        raise SystemExit('Usage: python3 analyse_catalogue_subject_themes.py ALMA_TXT_FOLDER OUTPUT_CSV')
    analyse_catalogue(sys.argv[1], sys.argv[2])
