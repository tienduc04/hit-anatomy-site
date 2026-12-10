songs["decade"] = pd.cut(songs["release_year"],
                         bins=[0, 1989, 1999, 2009, 2020],
                         labels=["before 1990", "1990s", "2000s", "2010s (+2020)"])
by_decade = songs.groupby("decade", observed=True).agg(
    n_songs=("track_id", "count"),
    avg_popularity=("track_popularity", "mean"),
    median_popularity=("track_popularity", "median"),
    hit60_share=("hit60", "mean"),
)
by_decade["hit60_share"] = (by_decade["hit60_share"] * 100).round(1)
print(by_decade.round(1))
fig, axes = plt.subplots(1, 2, figsize=(13, 4), gridspec_kw={"width_ratios": [1, 2]})
sns.boxplot(data=songs, x="decade", y="track_popularity", color="lightsteelblue", ax=axes[0])
axes[0].set_title("Popularity by release decade")
axes[0].set_xlabel("Release decade")
axes[0].set_ylabel("Popularity")
# Average popularity per release year (from 1990, only years with at least 30 songs)
by_year = songs[songs["release_year"] >= 1990].groupby("release_year")["track_popularity"].agg(["mean", "count"])
by_year = by_year[by_year["count"] >= 30]
axes[1].plot(by_year.index, by_year["mean"], marker="o", color="darkorange")
axes[1].axhline(songs["track_popularity"].mean(), color="gray", linestyle="--", label="Average of all songs")
axes[1].set_title("Average popularity by release year (years with 30+ songs, from 1990)")
axes[1].set_xlabel("Release year")
axes[1].xaxis.set_major_locator(plt.MaxNLocator(integer=True))
axes[1].set_ylabel("Average popularity")
axes[1].legend()
plt.tight_layout()
save_chart(fig, "05_popularity_by_decade_and_year")
