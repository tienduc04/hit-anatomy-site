# Sort the genres from highest to lowest median popularity
order = songs.groupby("main_genre")["track_popularity"].median().sort_values(ascending=False).index
# Box plot: line = median, box = middle 50% of songs, dots = unusual songs
fig, ax = plt.subplots(figsize=(8, 4))
sns.boxplot(data=songs, x="main_genre", y="track_popularity",
            order=order, color="lightsteelblue", ax=ax)
ax.set_title("Popularity by main genre")
ax.set_xlabel("Main genre")
ax.set_ylabel("Popularity")
plt.tight_layout()
# Median, average and number of songs per genre
print(songs.groupby("main_genre")["track_popularity"]
           .agg(["median", "mean", "count"]).round(1)
           .sort_values("median", ascending=False))
