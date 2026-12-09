# The text date is no longer needed (replaced by release_date)
songs = songs.drop(columns=["track_album_release_date"], errors="ignore")
# Rename columns to match the group's data contract
songs = songs.rename(columns={"song_age_years": "age_years",
                              "playlist_count": "n_playlists"}) \
             .rename(columns=lambda c: c.replace("subgenre_", "sub_"))
# Save the clean data
songs.to_csv("songs_clean.csv", index=False)
print("Saved songs_clean.csv:", songs.shape[0], "songs and", songs.shape[1], "columns")
print("Missing values left:", int(songs.isna().sum().sum()))
