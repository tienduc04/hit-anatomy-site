cluster_features = ["danceability", "energy", "loudness", "speechiness", "acousticness",
                    "instrumentalness", "liveness", "valence", "tempo"]
train_mask = (songs["is_test"] == 0).values
# Fit the scaler on training rows only, then scale every song with it
scaler = StandardScaler().fit(songs.loc[train_mask, cluster_features])
X_all = scaler.transform(songs[cluster_features])
X_train = X_all[train_mask]
print("Scaled training data:", X_train.shape)
print("Mean of each feature on training rows (should be ~0):", X_train.mean(axis=0).round(2))
