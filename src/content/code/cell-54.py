# Clean the names: lower case and no extra spaces, so small differences don't count
name_clean = songs["track_name"].str.lower().str.strip()
artist_clean = songs["track_artist"].str.lower().str.strip()
# Same name + same artist = same group number
songs["song_group"] = pd.factorize(name_clean + " || " + artist_clean)[0]
# How many groups, and how many songs are in groups with more than one version
group_sizes = songs.groupby("song_group").size()
print(len(songs), "songs belong to", songs["song_group"].nunique(), "song groups")
print("Song groups with more than one version:", (group_sizes > 1).sum())
print("Songs in those groups:", group_sizes[group_sizes > 1].sum())
