K = 6
kmeans = KMeans(n_clusters=K, n_init=10, random_state=RANDOM_STATE).fit(X_train)
# .predict gives every song (training and test) the nearest group centre
songs["cluster"] = kmeans.predict(X_all)
# Check: the groups should have a similar share in training and test
print(pd.crosstab(songs["is_test"].map({0: "train", 1: "test"}), songs["cluster"],
                  normalize="index").round(3))
