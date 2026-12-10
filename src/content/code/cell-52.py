# 1 = hit, 0 = not a hit
songs["hit60"] = (songs["track_popularity"] >= 60).astype(int)
songs["hit70"] = (songs["track_popularity"] >= 70).astype(int)
# Share of hits for each threshold
print("Share of hits with threshold 60:", round(songs["hit60"].mean() * 100, 1), "%")
print("Share of hits with threshold 70:", round(songs["hit70"].mean() * 100, 1), "%")
