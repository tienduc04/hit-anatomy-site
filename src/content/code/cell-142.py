import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.metrics import classification_report, roc_auc_score, confusion_matrix, accuracy_score, precision_score, recall_score, f1_score
from xgboost import XGBClassifier
# 1. Load the clean dataset
songs = pd.read_csv("songs_clean.csv")
# 2. Split into final Train and Test sets
train_df = songs[songs["is_test"] == 0].copy()
test_df = songs[songs["is_test"] == 1].copy()
# Define the features and target
audio_cols = [
    "danceability", "energy", "key", "loudness", "mode", "speechiness",
    "acousticness", "instrumentalness", "liveness", "valence", "tempo", "duration_ms"
]
genre_cols = [c for c in train_df.columns if c.startswith("genre_")]
sub_cols = [c for c in train_df.columns if c.startswith("sub_")]
feature_cols = audio_cols + genre_cols + sub_cols + ["age_years"]
X_train = train_df[feature_cols]
y_train = train_df["hit60"]
X_test = test_df[feature_cols]
y_test = test_df["hit60"]
# 3. Calculate class weights on Training Set
num_neg = (y_train == 0).sum()
num_pos = (y_train == 1).sum()
scale_pos_weight_val = num_neg / num_pos
# 4. Train the final weighted XGBoost model on the full training set
final_xgb = XGBClassifier(
    n_estimators=300,
    learning_rate=0.05,
    max_depth=5,
    subsample=0.8,
    scale_pos_weight=scale_pos_weight_val,
    random_state=42,
    n_jobs=-1,
    eval_metric="logloss"
)
final_xgb.fit(X_train, y_train)
# 5. Make probability predictions on the unseen test set
test_probs = final_xgb.predict_proba(X_test)[:, 1]
# 6. Apply the optimal threshold found during CV (0.5466)
optimal_threshold = 0.5466
y_pred_test = (test_probs >= optimal_threshold).astype(int)
# 7. Compute evaluation metrics on Test Set
test_accuracy = accuracy_score(y_test, y_pred_test)
test_precision = precision_score(y_test, y_pred_test)
test_recall = recall_score(y_test, y_pred_test)
test_f1 = f1_score(y_test, y_pred_test)
test_roc_auc = roc_auc_score(y_test, test_probs)
print(f"Decision Threshold applied: {optimal_threshold}")
print(f"Test Accuracy:  {test_accuracy:.4%}")
print(f"Test Precision: {test_precision:.4%} (Baseline positive rate: 22.80%)")
print(f"Test Recall:    {test_recall:.4%}")
print(f"Test F1-Score:  {test_f1:.4f}")
print(f"Test ROC-AUC:   {test_roc_auc:.4f}\n")
print(classification_report(y_test, y_pred_test, target_names=["Not a Hit", "Hit"]))
# 8. Plot Confusion Matrix
cm = confusion_matrix(y_test, y_pred_test)
plt.figure(figsize=(6, 5))
sns.heatmap(cm, annot=True, fmt="d", cmap="Purples", cbar=False,
            xticklabels=["Predicted Not a Hit", "Predicted Hit"],
            yticklabels=["Actual Not a Hit", "Actual Hit"])
plt.title("Final Test Set Confusion Matrix (Threshold = 0.55)")
plt.ylabel("Actual")
plt.xlabel("Predicted")
plt.tight_layout()
# 9. Final Summary comparison across all classification strategies
comparison_data = {
    "Model / Strategy": [
        "Baseline (Dummy Classifier)",
        "Logistic Regression (Unweighted, Default Threshold)",
        "Decision Tree (Unweighted, Default Threshold)",
        "Random Forest (Unweighted, Default Threshold)",
        "XGBoost (Unweighted, Default Threshold)",
        "XGBoost (Weighted & Threshold-Tuned) [TEST SET EVAL]"
    ],
    "Accuracy": ["77.41%", "81.10%", "79.52%", "80.95%", "81.34%", f"{test_accuracy:.2%}"],
    "Precision": ["0.00%", "72.99%", "62.52%", "67.82%", "68.80%", f"{test_precision:.2%}"],
    "Recall": ["0.00%", "26.01%", "23.38%", "29.88%", "31.91%", f"{test_recall:.2%}"],
    "F1-Score": ["0.0000", "0.3830", "0.3400", "0.4145", "0.4359", f"{test_f1:.4f}"],
    "ROC-AUC": ["0.5000", "0.7881", "0.7231", "0.8057", "0.8157", f"{test_roc_auc:.4f}"]
}
comparison_df = pd.DataFrame(comparison_data)
import IPython.display as display
display.display(comparison_df)
