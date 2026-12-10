import pandas as pd
import numpy as np
# Load the clean dataset
songs = pd.read_csv("songs_clean.csv")
# Print the total number of songs
total_songs = len(songs)
print(f"Total unique songs: {total_songs}\n")
# Calculate counts and percentages for threshold 60
hit60_count = songs["hit60"].sum()
hit60_pct = (hit60_count / total_songs) * 100
# Calculate counts and percentages for threshold 70
hit70_count = songs["hit70"].sum()
hit70_pct = (hit70_count / total_songs) * 100
print(f"Threshold 60 (Popularity >= 60):")
print(f"  - Number of Hits: {hit60_count}")
print(f"  - Number of Non-Hits: {total_songs - hit60_count}")
print(f"  - Hit Share: {hit60_pct:.2f}%\n")
print(f"Threshold 70 (Popularity >= 70):")
print(f"  - Number of Hits: {hit70_count}")
print(f"  - Number of Non-Hits: {total_songs - hit70_count}")
print(f"  - Hit Share: {hit70_pct:.2f}%\n")
# Share of hits in Train vs Test to ensure balanced distribution
print(songs.groupby("is_test")[["hit60", "hit70"]].mean().round(4))
