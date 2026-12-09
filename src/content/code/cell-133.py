import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.model_selection import GroupKFold, cross_val_predict
from sklearn.metrics import precision_recall_curve, classification_report, f1_score
from xgboost import XGBClassifier
# 1. Load the clean dataset
songs = pd.read_csv("songs_clean.csv")
train_df = songs[songs["is_test"] == 0].copy()
# 2. Define the features and target
audio_cols = [
    "danceability", "energy", "key", "loudness", "mode", "speechiness",
    "acousticness", "instrumentalness", "liveness", "valence", "tempo", "duration_ms"
]
genre_cols = [c for c in train_df.columns if c.startswith("genre_")]
sub_cols = [c for c in train_df.columns if c.startswith("sub_")]
feature_cols = audio_cols + genre_cols + sub_cols + ["age_years"]
X_train = train_df[feature_cols]
y_train = train_df["hit60"]
groups = train_df["song_group"]
# 3. Calculate class weights for XGBoost (scale_pos_weight)
num_neg = (y_train == 0).sum()
num_pos = (y_train == 1).sum()
scale_pos_weight_val = num_neg / num_pos
print(f"Imbalance Ratio (Negative / Positive): {scale_pos_weight_val:.2f}")
# 4. Instantiate weighted XGBoost model
weighted_xgb = XGBClassifier(
    n_estimators=300,
    learning_rate=0.05,
    max_depth=5,
    subsample=0.8,
    scale_pos_weight=scale_pos_weight_val,
    random_state=42,
    n_jobs=-1,
    eval_metric="logloss"
)
# 5. Get out-of-fold probability predictions using GroupKFold
gkf = GroupKFold(n_splits=5)
y_probs = cross_val_predict(
    weighted_xgb, X_train, y_train,
    groups=groups,
    cv=gkf,
    method="predict_proba",
    n_jobs=-1
)[:, 1]
# 6. Generate Precision-Recall curve metrics
precisions, recalls, thresholds = precision_recall_curve(y_train, y_probs)
# Find the optimal threshold based on max F1-Score
f1_scores = [2 * (p * r) / (p + r) if (p + r) > 0 else 0 for p, r in zip(precisions, recalls)]
best_idx = np.argmax(f1_scores)
best_threshold = thresholds[best_idx] if best_idx < len(thresholds) else 0.5
best_f1 = f1_scores[best_idx]
print(f"\nOptimal Threshold (maximizing F1): {best_threshold:.4f}")
print(f"Max CV F1-Score: {best_f1:.4f}")
print(f"Precision at this threshold: {precisions[best_idx]:.4f}")
print(f"Recall at this threshold: {recalls[best_idx]:.4f}")
# 7. Apply the optimal threshold to get final tuned predictions
y_pred_tuned = (y_probs >= best_threshold).astype(int)
print(classification_report(y_train, y_pred_tuned, target_names=["Not a Hit", "Hit"]))
# 8. Plot the Precision-Recall Curve with the optimal point marked
plt.figure(figsize=(8, 6))
plt.plot(recalls, precisions, label="XGBoost (Weighted)", color="purple", lw=2)
plt.scatter(recalls[best_idx], precisions[best_idx], color="red", marker="o", s=100,
            label=f"Optimal Threshold ({best_threshold:.2f})")
plt.xlabel("Recall")
plt.ylabel("Precision")
plt.title("Precision-Recall Curve with Threshold Tuning")
plt.legend(loc="best")
plt.grid(True)
