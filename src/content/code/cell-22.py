# Share of songs with popularity 0, by number of playlists (3 or more grouped together)
playlist_group = songs["playlist_count"].clip(upper=3).astype(str).replace("3", "3+")
zero_check = songs.groupby(playlist_group)["track_popularity"].agg(
    songs="count",
    share_zero=lambda x: round((x == 0).mean() * 100, 1),
)
print(zero_check)
