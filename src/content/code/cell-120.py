import numpy as np
import joblib
from sklearn.base import clone
from sklearn.metrics import r2_score, mean_squared_error, mean_absolute_error
# Parameters from Step 4, written as text for the results table
best_params = {
    "mean": "strategy=mean",
    "linear": "-",
    "ridge": "alpha=1.0",
    "lasso": "alpha=0.1",
    "tree": "max_depth=8, min_samples_leaf=50",
    "forest": "n_estimators=200, max_depth=16, max_features=0.5, min_samples_leaf=5",
    "xgboost": "n_estimators=300, learning_rate=0.05, max_depth=5, subsample=0.8",
}
def make_model(model_name, fs_cols):
    """Fresh copy of the model; linear models get scaling of the continuous columns."""
    reg = clone(models[model_name])
    if model_name in linear_models:
        scale_cols = [c for c in fs_cols if c in continuous_cols]
        prep = ColumnTransformer([("scale", StandardScaler(), scale_cols)], remainder="passthrough")
        return Pipeline([("prep", prep), ("model", reg)])
    return reg
# Choose the best combination by CV R2 BEFORE looking at the test set
best = cv_results.loc[cv_results["cv_r2"].idxmax()]
print("Best by CV:", best["model"], "|", best["feature_set"], "|", best["zero_handling"],
      "| CV R2 =", round(best["cv_r2"], 3))
rows = []
for zero_handling in ["keep", "drop"]:
    # "drop" removes popularity-0 songs from BOTH training and test data
    tr = train if zero_handling == "keep" else train[train["track_popularity"] > 0]
    te = test if zero_handling == "keep" else test[test["track_popularity"] > 0]
    for fs_name, fs_cols in feature_sets.items():
        for model_name in models:
            model = make_model(model_name, fs_cols)
            model.fit(tr[fs_cols], tr["track_popularity"])
            pred = model.predict(te[fs_cols])
            y_true = te["track_popularity"]
            cv_r2 = cv_results.query(
                "model == @model_name and feature_set == @fs_name and zero_handling == @zero_handling"
            )["cv_r2"].iloc[0]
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
            # keep only the best model (keeping all 70 would use too much memory)
            if (model_name, fs_name, zero_handling) == (best["model"], best["feature_set"], best["zero_handling"]):
                best_model = model
regression_results = pd.DataFrame(rows)
regression_results.to_csv("regression_results.csv", index=False)
joblib.dump(best_model, "best_regression_model.joblib")
# Sanity checks
assert len(regression_results) == 70
assert regression_results["test_r2"].max() < 0.5, "Test R2 >= 0.5: check for leakage"
regression_results.sort_values("cv_r2", ascending=False).head(10)
