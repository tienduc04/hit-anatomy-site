# Split into training and test songs using the fixed split
train = songs_clean.loc[songs_clean["is_test"] == 0].copy()
test = songs_clean.loc[songs_clean["is_test"] == 1].copy()
print("Training songs:", len(train), "| Test songs:", len(test))
# Feature sets: each one adds one group of features to the previous one, so we can see how much each group adds to R2
base = audio_cols + genre_cols + ["age_years"]
feature_sets = {
    "audio": audio_cols,
    "audio + genre": audio_cols + genre_cols,
    "audio + genre + age": base,
    "audio + genre + age + playlists": base + ["n_playlists"],
    "audio + genre + subgenre + age": base + sub_cols,
}
# Checks: number of columns per set, and no column that contains the answer
forbidden = {"track_popularity", "hit60", "hit70", "song_group", "is_test", "track_id"}
for name, cols in feature_sets.items():
  assert not forbidden & set(cols), f"{name} contains a forbidden column"
  print(f"{name}: {len(cols)} columns")
