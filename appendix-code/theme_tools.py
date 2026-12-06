"""The same eleven keyword groups are used for both NLS datasets."""

# A dictionary connects each theme name to a list of terms. Keeping the list
# here means the catalogue and consultation scripts use identical definitions.
THEMES = {
    'History and heritage': ['history', 'historical'],
    'Scotland': ['scotland', 'scottish', 'scots', 'gaelic'],
    'Law, politics and government': ['law', 'legal', 'politics', 'political', 'government', 'parliament'],
    'Art, architecture and visual culture': [
        'art', 'arts', 'artists', 'architecture', 'photography', 'design', 'designs', 'portraits'],
    'Religion and belief': ['religion', 'religious', 'christian', 'church', 'bible', 'theology', 'sermons'],
    'Fiction and stories': ['fiction', 'novel', 'novels', 'stories', 'tales', 'fables'],
    'Travel, geography and place': ['travel', 'geography', 'maps', 'guidebooks', 'guidebook'],
    'Science, technology and medicine': [
        'science', 'technology', 'engineering', 'medicine', 'medical', 'chemistry', 'physics', 'biology', 'mathematics'],
    'Poetry, ballads and verse': ['poetry', 'poems', 'ballads', 'verse'],
    'Music and song': ['music', 'songs', 'hymns', 'opera'],
    'Children and young people': [
        'children', 'juvenile', 'young adult', 'picture book', 'board book', 'readers (elementary)'],
}

def empty_theme_counts():
    """Start a new tally with zero for each theme, including absent themes."""
    counts = {}
    for theme in THEMES:
        counts[theme] = 0
    return counts

def read_field(record, field_name):
    """Find a labelled value such as Subject in one catalogue record."""
    # Tabs divide the fields. Split each field at its first colon so that
    # a second colon within a title or description stays part of the value.
    for entry in record.split('\t'):
        parts = entry.split(':', 1)
        if len(parts) == 2 and parts[0].strip() == field_name:
            return parts[1].strip()
    return ''

def is_word_character(character):
    # The original matching rule treats Unicode letters, numbers and underscores
    # as word characters. An empty slice at either end is a valid boundary.
    return character.isalnum() or character == '_'

def has_keyword(subject, keyword):
    """Find a full term or phrase without matching 'art' inside 'cartography'."""
    if keyword not in subject:
        return False
    start = 0
    # Splitting gives the text before each occurrence. Work out its position
    # in the original text so we can inspect the characters on both sides.
    for before_keyword in subject.split(keyword)[:-1]:
        start = start + len(before_keyword)
        end = start + len(keyword)
        before = subject[start - 1:start]
        after = subject[end:end + 1]
        if not is_word_character(before) and not is_word_character(after):
            return True
        start = end
    return False

def has_theme(subject, theme):
    # Return as soon as one keyword matches. This gives each record a maximum
    # of one count per theme, even if several terms for that theme occur.
    for keyword in THEMES[theme]:
        if has_keyword(subject, keyword):
            return True
    return False

def matching_themes(subject):
    # casefold is a standard string method for case-insensitive matching.
    subject = subject.casefold()
    matches = []
    # Check every theme in turn. A subject can still match several themes.
    for theme in THEMES:
        if has_theme(subject, theme):
            matches.append(theme)
    return matches
