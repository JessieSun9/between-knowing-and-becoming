# Between Knowing and Becoming — core Python submission

Data Science for Design, Assignment 2, Group 5

The four annotated Python files in this archive total 292 lines. They cover the three data-processing methods that connect the library's source data to our installation and website.

| File | Inputs and outputs |
| --- | --- |
| `build_plate_layout.py` | Reads the five LAS scans and exports the centre, density and diameter of each hole on the plate. |
| `analyse_catalogue_subject_themes.py` | Reads the catalogue text records and exports the eleven subject counts and metadata coverage used in the report. |
| `consultation_theme_counts.py` | Reads the annual CSV files and exports the eleven theme counts for each year, plus the overall totals. The annual theme counts are what the website uses for volume and retrigger timing. |
| `theme_tools.py` | Defines the shared keywords and whole-term matching for the two text datasets. |

The scripts use the course's loops, conditions, dictionaries, file reading and NumPy arrays. The LiDAR script also needs `laspy` to open the binary LAS files. Its comments explain the array operations used to process the full scans. The web interaction and replay run separately in the browser. This core selection exports the analysis and plate layout. This folder corresponds to Appendix A of the project report; the website interaction code is separate.

## Reproduce the three tables

Start in the folder containing this README. Replace the example paths with your downloaded source data folders. The catalogue path is the extracted `Alma_txt` directory, and the other two folders contain the five annual consultation CSVs and the five LAS files respectively. The result tables from the full dataset are included in `results/`.

```sh
python3 -m pip install -r requirements.txt
python3 build_plate_layout.py '/path/to/nls-data-lidar' results/plate_holes.csv
python3 analyse_catalogue_subject_themes.py '/path/to/Alma_txt' results/catalogue_subject_theme_counts.csv
python3 consultation_theme_counts.py '/path/to/nls-collections-consultation-data' results/consultation_theme_counts.csv
```

## Data sources

- [George IV Bridge LiDAR scans](https://doi.org/10.34812/6ch4-rp49), University of Edinburgh and National Library of Scotland. Collected by Dr Asad Khan and licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- [NLS catalogue of published material](https://doi.org/10.34812/fbc2-b228)
- [NLS collections consultation data, 2019–2023](https://doi.org/10.34812/yqqg-d273)
- [Public artefact](https://jessiesun9.github.io/between-knowing-and-becoming/)

## Report appendix mapping

| Report listing | Source |
| --- | --- |
| A1. Point-cloud loading and XY grid counting | `build_plate_layout.py`, lines 1–55 |
| A2. Density, hole positions and plate CSV export | `build_plate_layout.py`, lines 56–116 |
| A3. Shared themes and subject-field extraction | `theme_tools.py`, lines 1–42 |
| A4. Whole-term keyword and theme matching | `theme_tools.py`, lines 43–77 |
| A5. Catalogue subject counting and CSV export | `analyse_catalogue_subject_themes.py`, lines 1–57 |
| A6. Annual consultation counting and CSV export | `consultation_theme_counts.py`, lines 1–42 |

Source line counts include comments and blank lines. Code images in the report wrap long lines visually; the Python files retain the original source formatting.

## Repository contents

Raw LAS scans, catalogue records and consultation source CSVs are not bundled here. Download them from the data-source links above. The `results/` directory contains the three derived tables.
