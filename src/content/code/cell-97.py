# Check 2: each song has only one row
assert not songs_clean["track_id"].duplicated().any()
# Check 3: no song_group appears in both the training and the test set
# (otherwise a remix in the test set could be "learned" from its original in the training set)
train_groups = set(songs_clean.loc[songs_clean["is_test"] == 0, "song_group"])
test_groups = set(songs_clean.loc[songs_clean["is_test"] == 1, "song_group"])
shared_groups = train_groups & test_groups
assert len(shared_groups) == 0, f"{len(shared_groups)} song groups are in both train and test"
print(songs_clean["is_test"].value_counts())   # 0 = training songs, 1 = test songs
