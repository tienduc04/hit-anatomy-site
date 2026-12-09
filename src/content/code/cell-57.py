# Split the songs: 80% training, 20% test, using song groups
def group_split(data, group_column, test_size=0.2, random_state=RANDOM_STATE):
    """Returns 1 for test rows and 0 for training rows. All versions of a song land on the same side."""
    splitter = GroupShuffleSplit(n_splits=1, test_size=test_size, random_state=random_state)
    train_idx, test_idx = next(splitter.split(data, groups=data[group_column]))
    is_test = np.zeros(len(data), dtype=int)
    is_test[test_idx] = 1
    return is_test
songs["is_test"] = group_split(songs, "song_group")
print("Training songs:", (songs["is_test"] == 0).sum())
print("Test songs:    ", (songs["is_test"] == 1).sum())
# Check 1: no song group is in both training and test (must be 0)
train_groups = set(songs.loc[songs["is_test"] == 0, "song_group"])
test_groups = set(songs.loc[songs["is_test"] == 1, "song_group"])
print("Song groups in both parts:", len(train_groups & test_groups))
# Check 2: the share of hits is similar in both parts
print(songs.groupby("is_test")[["hit60", "hit70"]].mean().round(3))
