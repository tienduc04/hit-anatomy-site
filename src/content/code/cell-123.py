# Step 7: add Rachel's sound types (Part 2) as 0/1 columns
clusters = pd.read_csv("songs_with_clusters.csv", usecols=["track_id", "cluster"])
cluster_dummies = pd.get_dummies(clusters["cluster"], prefix="cluster", dtype=int)
cluster_cols = list(cluster_dummies.columns)
clusters = pd.concat([clusters[["track_id"]], cluster_dummies], axis=1)
# errors="ignore" lets this cell run twice without creating duplicate columns
train = train.drop(columns=cluster_cols, errors="ignore").merge(clusters, on="track_id", how="left", validate="one_to_one")
test = test.drop(columns=cluster_cols, errors="ignore").merge(clusters, on="track_id", how="left", validate="one_to_one")
assert len(cluster_cols) == 6, cluster_cols
assert train[cluster_cols].notna().all().all() and test[cluster_cols].notna().all().all(), "songs without a cluster"
assert (train[cluster_cols].sum(axis=1) == 1).all(), "each song must be in exactly one cluster"
cluster_sets = {
    "audio + clusters": audio_cols + cluster_cols,
    "audio + genre + subgenre + age + clusters": base + sub_cols + cluster_cols,
}
# Same procedure as Steps 5 and 6: CV R2 on the training songs, then one test evaluation
rows = []
for zero_handling in ["keep", "drop"]:
    tr = train if zero_handling == "keep" else train[train["track_popularity"] > 0]
    te = test if zero_handling == "keep" else test[test["track_popularity"] > 0]
    for fs_name, fs_cols in cluster_sets.items():
        for model_name in models:
            cv_r2 = cross_val_score(make_model(model_name, fs_cols), tr[fs_cols], tr["track_popularity"],
                                    cv=GroupKFold(n_splits=5), groups=tr["song_group"], scoring="r2").mean()
            model = make_model(model_name, fs_cols)
            model.fit(tr[fs_cols], tr["track_popularity"])
            pred = model.predict(te[fs_cols])
            y_true = te["track_popularity"]
            rows.append({
                "model": model_name,
                "feature_set": fs_name,
                "zero_handling": zero_handling,
                "cv_r2": round(cv_r2, 3),
                "test_r2": round(r2_score(y_true, pred), 3),
                "test_rmse": round(np.sqrt(mean_squared_error(y_true, pred)), 2),
                "test_mae": round(mean_absolute_error(y_true, pred), 2),
                "best_params": best_params[model_name],
            })
            print(f"{zero_handling} | {fs_name} | {model_name}: CV R2 = {cv_r2:.3f}")
cluster_results = pd.DataFrame(rows)
# Add the new rows to the results table (drop old cluster rows first, so the cell can run twice)
regression_results = pd.concat(
    [regression_results[~regression_results["feature_set"].isin(cluster_sets)], cluster_results],
    ignore_index=True,
)
assert len(regression_results) == 70 + 28
assert regression_results["test_r2"].max() < 0.5, "Test R2 >= 0.5: check for leakage"
regression_results.to_csv("regression_results.csv", index=False)
# If a cluster feature set is now the best by CV R2, save that model instead
new_best = regression_results.loc[regression_results["cv_r2"].idxmax()]
print("Best by CV after Step 7:", new_best["model"], "|", new_best["feature_set"], "|", new_best["zero_handling"],
      "| CV R2 =", new_best["cv_r2"])
if new_best["feature_set"] in cluster_sets:
    fs_cols = cluster_sets[new_best["feature_set"]]
    tr = train if new_best["zero_handling"] == "keep" else train[train["track_popularity"] > 0]
    best_model = make_model(new_best["model"], fs_cols).fit(tr[fs_cols], tr["track_popularity"])
    joblib.dump(best_model, "best_regression_model.joblib")
# Compare each cluster set with the same set without clusters (XGBoost)
compare = regression_results.query("model == 'xgboost'").set_index(["zero_handling", "feature_set"])[["cv_r2", "test_r2", "test_mae"]]
compare.loc[[("keep", "audio"), ("keep", "audio + clusters"),
             ("keep", "audio + genre + subgenre + age"), ("keep", "audio + genre + subgenre + age + clusters"),
             ("drop", "audio"), ("drop", "audio + clusters"),
             ("drop", "audio + genre + subgenre + age"), ("drop", "audio + genre + subgenre + age + clusters")]]
