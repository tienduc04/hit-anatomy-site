from sklearn.model_selection import validation_curve
import matplotlib.pyplot as plt
depths = [4, 8, 12, 16, 20, 25]
train_scores, val_scores = validation_curve(
    RandomForestRegressor(n_estimators=100, max_features=0.5, min_samples_leaf=5,
                          random_state=42, n_jobs=-1),
    X, y,
    param_name="max_depth",
    param_range=depths,
    groups=train["song_group"],
    cv=GroupKFold(n_splits=5),
    scoring="r2",
)
plt.plot(depths, train_scores.mean(axis=1), marker="o", label="train")
plt.plot(depths, val_scores.mean(axis=1), marker="o", label="validation (CV)")
plt.xlabel("max_depth")
plt.ylabel("R²")
plt.title("Random forest: validation curve for max_depth")
plt.legend()
for d, tr, va in zip(depths, train_scores.mean(axis=1), val_scores.mean(axis=1)):
    print(f"max_depth={d:2d}  train R2={tr:.3f}  CV R2={va:.3f}")
