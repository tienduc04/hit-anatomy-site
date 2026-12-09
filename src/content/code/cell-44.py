# Group songs by number of playlists (4 or more together, because there are very few)
playlist_group = songs["playlist_count"].clip(upper=4).astype(str).replace("4", "4+")
# Average popularity and number of songs per group
by_playlists = songs.groupby(playlist_group)["track_popularity"].agg(["mean", "count"]).round(1)
print(by_playlists)
# Bar chart
fig, ax = plt.subplots(figsize=(6, 4))
ax.bar(by_playlists.index, by_playlists["mean"], color="seagreen")
ax.set_title("Average popularity by number of playlists")
ax.set_xlabel("Number of playlists the song is in")
ax.set_ylabel("Average popularity")
plt.tight_layout()
