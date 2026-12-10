# Load the clean dataset
songs_clean = pd.read_csv("songs_clean.csv")
# Total unique songs including those with 0 popularity
total_songs_all = len(songs_clean)
print(f"Total unique songs (including 0 popularity): {total_songs_all}")
# Filter out songs with 0 popularity
songs_no_zero = songs_clean[songs_clean["track_popularity"] > 0]
total_songs_no_zero = len(songs_no_zero)
print(f"Total unique songs (excluding 0 popularity): {total_songs_no_zero}\n")
# Calculate counts and percentages for threshold 60
hit60_count = songs_no_zero["hit60"].sum()
hit60_pct = (hit60_count / total_songs_no_zero) * 100
# Calculate counts and percentages for threshold 70
hit70_count = songs_no_zero["hit70"].sum()
hit70_pct = (hit70_count / total_songs_no_zero) * 100
print(f"  - Number of Hits: {hit60_count}")
print(f"  - Hit Share: {hit60_pct:.2f}% (compared to 22.63% with zeros)\n")
print(f"  - Number of Hits: {hit70_count}")
print(f"  - Hit Share: {hit70_pct:.2f}% (compared to 9.29% with zeros)")
