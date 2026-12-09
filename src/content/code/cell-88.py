# Extra: average popularity of each sound type within each decade
cluster_decade = songs.pivot_table(index="cluster_name", columns="decade", values="track_popularity",
                                   aggfunc="mean", observed=True).round(1)
counts = songs.pivot_table(index="cluster_name", columns="decade", values="track_id",
                           aggfunc="count", observed=True)
fig, ax = plt.subplots(figsize=(8, 0.6 * K + 2))
sns.heatmap(cluster_decade, annot=True, fmt=".0f", cmap="Greens", ax=ax)
ax.set_title("Average popularity by sound type and release decade")
plt.tight_layout()
save_chart(fig, "07_popularity_cluster_by_decade")
print(counts)
