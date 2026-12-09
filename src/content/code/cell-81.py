order = songs.groupby("cluster_name")["track_popularity"].median().sort_values(ascending=False).index
fig, axes = plt.subplots(1, 2, figsize=(12, 4), gridspec_kw={"width_ratios": [2, 1]})
sns.boxplot(data=songs, x="cluster_name", y="track_popularity", order=order,
            color="lightsteelblue", ax=axes[0])
axes[0].set_title("Popularity by sound type")
axes[0].set_xlabel("")
axes[0].set_ylabel("Popularity")
axes[0].tick_params(axis="x", rotation=20)
hit_share = songs.groupby("cluster_name")["hit60"].mean().reindex(order) * 100
axes[1].bar(hit_share.index, hit_share.values, color="seagreen")
axes[1].set_title("Share of hits (popularity >= 60)")
axes[1].set_ylabel("% of songs")
axes[1].tick_params(axis="x", rotation=20)
plt.tight_layout()
save_chart(fig, "04_popularity_by_cluster")
# Are the differences bigger than chance? Kruskal-Wallis test (compares medians, no normality needed)
groups = [g["track_popularity"].values for _, g in songs.groupby("cluster")]
stat, p = kruskal(*groups)
print(f"Kruskal-Wallis: H = {stat:.1f}, p = {p:.2g}")
# How much of popularity the groups explain (eta squared = share of variance between groups)
grand = songs["track_popularity"].mean()
between = songs.groupby("cluster")["track_popularity"].apply(lambda x: len(x) * (x.mean() - grand) ** 2).sum()
total = ((songs["track_popularity"] - grand) ** 2).sum()
print(f"Share of popularity variance explained by the sound type: {between / total * 100:.1f}%")
