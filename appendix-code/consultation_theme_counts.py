"""Calculate the eleven annual consultation counts that drive the sound."""
import csv
import sys
from theme_tools import empty_theme_counts, matching_themes

def annual_counts(folder, year):
    counts = empty_theme_counts()
    total_loans = 0
    filename = folder + '/' + str(year) + '-collections-consultation-data.csv'
    with open(filename, encoding='utf-8-sig', errors='replace', newline='') as source:
        rows = csv.reader(source)
        header = next(rows)  # The first row lists field names.
        subject_column = header.index('Subjects')
        loans_column = header.index('Loans (In House + Not In House)')
        for row in rows:
            if row:
                # A row can represent several consultations. An empty Loans
                # field adds zero, and a blank subject matches no theme.
                loans = 0
                if row[loans_column] != '':
                    loans = int(row[loans_column])
                # Count each consultation once overall and once per matching
                # theme. The theme totals can therefore overlap.
                total_loans = total_loans + loans
                for theme in matching_themes(row[subject_column].strip()):
                    counts[theme] = counts[theme] + loans
    return counts, total_loans

def write_counts(folder, output_file):
    with open(output_file, 'w', newline='', encoding='utf-8') as destination:
        writer = csv.writer(destination)
        writer.writerow(['year', 'theme', 'consultations'])
        for year in range(2019, 2024):
            counts, total = annual_counts(folder, year)
            for theme in counts:
                writer.writerow([year, theme, counts[theme]])
            writer.writerow([year, 'All consultations', total])

if __name__ == '__main__':
    if len(sys.argv) != 3:
        raise SystemExit('Usage: python3 consultation_theme_counts.py CONSULTATION_FOLDER OUTPUT_CSV')
    write_counts(sys.argv[1], sys.argv[2])
