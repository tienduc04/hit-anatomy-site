from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.model_selection import GroupKFold, cross_val_score
from sklearn.dummy import DummyRegressor
from sklearn.linear_model import LinearRegression, Ridge, Lasso
# Data
cols = feature_sets["audio + genre + age"]
X = train[cols]
y = train["track_popularity"]
# Continuous columns = the only ones we scale
continuous_cols = [c for c in audio_cols if c not in ["key", "mode"]] + ["age_years", "n_playlists"]
scale_cols = [c for c in cols if c in continuous_cols]
preprocess = ColumnTransformer(
    [("scale", StandardScaler(), scale_cols)],
    remainder = "passthrough"
)
print("Scaled columns:", len(scale_cols), scale_cols)
# Model
baselines = {
    "mean": DummyRegressor(strategy="mean"),
    "linear": LinearRegression(),
    "ridge": Ridge(alpha=1.0),
    "lasso": Lasso(alpha=0.1, max_iter=10000)
}
baseline_scores = {}
for name, reg in baselines.items():
    model = Pipeline([("prep", preprocess), ("model", reg)])
    scores = cross_val_score(model, X, y,
                             cv=GroupKFold(n_splits=5),
                             groups=train["song_group"],
                             scoring="r2")
    baseline_scores[name] = scores.mean()
    print(f"{name:7s} CV R2 per fold: {scores.round(3)}  mean: {scores.mean():.3f}")
# Sanity check: the mean model knows nothing, so its R2 must be about 0
assert abs(baseline_scores["mean"]) < 0.01, "Dummy R2 should be about 0"
