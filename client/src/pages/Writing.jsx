import { useState } from "react";
import { Link } from "react-router-dom";
import { POSTS, readableDate } from "../data/writing";
import { WRITING_CATEGORIES } from "../data/writing-categories";
import { COVER_WORDS } from "../art/cover-words";
import PageArt from "../components/PageArt";
import "./Writing.css";

function Writing() {
    const [category, setCategory] = useState("All articles");
    const categories = ["All articles", ...WRITING_CATEGORIES];
    const visible =
        category === "All articles"
            ? POSTS
            : POSTS.filter((post) => post.category === category);
    return (
        <article className="page">
            <PageArt seed="writing" count={2} />
            <header className="page-head">
                <h1>Writing</h1>
                <p>
                    Notes on building products, understanding how they work, and
                    the wider questions that shape those decisions.
                </p>
            </header>
            <div
                className="writing-filters"
                role="group"
                aria-label="Filter articles"
            >
                {categories.map((name) => (
                    <button
                        key={name}
                        type="button"
                        aria-pressed={category === name}
                        onClick={() => setCategory(name)}
                    >
                        {name}{" "}
                        <span>
                            {name === "All articles"
                                ? POSTS.length
                                : POSTS.filter((post) => post.category === name)
                                      .length}
                        </span>
                    </button>
                ))}
            </div>
            <p className="writing-count" aria-live="polite">
                {visible.length} articles
            </p>
            <ul className="post-list">
                {visible.map((post) => (
                    <li key={post.slug}>
                        <Link to={`/blogs/${post.slug}`}>
                            {post.card && (
                                <span className="post-card">
                                    <img
                                        src={post.card}
                                        alt=""
                                        loading="lazy"
                                    />
                                    {COVER_WORDS[post.slug] && (
                                        <span className="card-line">
                                            {COVER_WORDS[post.slug]}
                                        </span>
                                    )}
                                </span>
                            )}
                            <div>
                                <h2>{post.title}</h2>
                                <p className="post-summary">{post.summary}</p>
                                <p className="post-meta">
                                    {[
                                        ...new Set(
                                            [post.category, post.about].filter(
                                                Boolean
                                            )
                                        ),
                                    ].join(" · ")}{" "}
                                    · {readableDate(post.date)}
                                </p>
                            </div>
                        </Link>
                    </li>
                ))}
            </ul>
        </article>
    );
}

export default Writing;
