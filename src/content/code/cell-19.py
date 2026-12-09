# Popularity per unique song (each song counted once)
print("Average popularity (unique songs):", round(songs["track_popularity"].mean(), 1))
print("Median popularity (unique songs): ", songs["track_popularity"].median())
print("Share with popularity 0 (unique songs):", round((songs["track_popularity"] == 0).mean() * 100, 1), "%")
