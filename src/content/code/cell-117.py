import time
models = {
    "mean": DummyRegressor(strategy="mean"),
    "linear": LinearRegression(),
    "ridge": Ridge(alpha=1.0),
    "lasso": Lasso(alpha=0.1, max_iter=10000),
    "tree": DecisionTreeRegressor(max_depth=8, min_samples_leaf=50, random_state=42),
    "forest": RandomForestRegressor(n_estimators=200, max_depth=16, max_features=0.5,
                                    min_samples_leaf=5, random_state=42, n_jobs=-1),
    "xgboost": XGBRegressor(n_estimators=300, learning_rate=0.05, max_depth=5,
                            subsample=0.8, random_state=42, n_jobs=-1)
}
linear_models = {"mean", "linear", "ridge", "lasso"}   # these get scaling
results = []
start = time.time()
for zero_handling in ["keep", "drop"]:
    # "drop" removes songs with popularity 0 from the training data
    data = train if zero_handling == "keep" else train[train["track_popularity"] > 0]
    print(f"\n=== zero_handling = {zero_handling}: {len(data)} training songs ===")
    for fs_name, fs_cols in feature_sets.items():
        X_fs = data[fs_cols]
        y_fs = data["track_popularity"]
        for model_name, reg in models.items():
            if model_name in linear_models:
                scale_cols = [c for c in fs_cols if c in continuous_cols]
                prep = ColumnTransformer([("scale", StandardScaler(), scale_cols)], remainder="passthrough")
                model = Pipeline([("prep", prep), ("model", reg)])
            else:
                model = reg   # trees need no scaling
            scores = cross_val_score(model, X_fs, y_fs,
                                     cv=GroupKFold(n_splits=5),
                                     groups=data["song_group"],   # from data, not train
                                     scoring="r2")
            results.append({"model": model_name, "feature_set": fs_name,
                            "zero_handling": zero_handling, "cv_r2": scores.mean()})
            print(f"{fs_name:32s} {model_name:8s} CV R2 = {scores.mean():.3f}")
print(f"\nDone in {(time.time() - start) / 60:.1f} minutes")
cv_results = pd.DataFrame(results)
# Sanity checks: 7 models x 5 feature sets x 2 zero handlings, and the Step 4 result is reproduced
assert len(cv_results) == 70, f"{len(cv_results)} rows instead of 70"
check = cv_results.query("model == 'xgboost' and feature_set == 'audio + genre + age' and zero_handling == 'keep'")
assert abs(check["cv_r2"].iloc[0] - 0.217) < 0.005, "Result differs from Step 4"
