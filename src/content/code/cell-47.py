# Columns to compare (key and mode are left out: they are categories, not numbers)
audio_features = ["danceability", "energy", "loudness", "speechiness",
                  "acousticness", "instrumentalness", "liveness", "valence", "tempo", "duration_ms"]
corr = songs[audio_features + ["song_age_years", "playlist_count", "track_popularity"]].corr()
# Heatmap: red = move up together, blue = one goes up while the other goes down, white = no relation
fig, ax = plt.subplots(figsize=(10, 8))
sns.heatmap(corr, annot=True, fmt=".2f", cmap="coolwarm", center=0, ax=ax, annot_kws={"size": 7})
ax.set_title("Correlation between features and popularity")
plt.tight_layout()
# Correlation of each feature with popularity, sorted
print(corr["track_popularity"].drop("track_popularity").sort_values().round(3))
