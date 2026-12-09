# Find songs with tempo 0 or shorter than 10 seconds
invalid = (songs["tempo"] == 0) | (songs["duration_ms"] < 10000)
print(songs.loc[invalid, ["track_name", "track_artist", "tempo", "duration_ms", "track_popularity"]])
# Remove them
songs = songs[~invalid].reset_index(drop=True)
print("Songs left:", len(songs))
