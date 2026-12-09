# Remove rows where the song name or artist is missing
rows_before = len(df)
df = df.dropna(subset=["track_name", "track_artist"])
print(f"Removed {rows_before - len(df)} rows with missing names. Rows left: {len(df)}")
