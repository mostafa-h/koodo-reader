import React from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import Parser from "html-react-parser";
import { ConfigService } from "../../assets/lib/kookit-extra-browser.min";
import {
  BookCover,
  Button,
  Icon,
  IconButton,
  SectionHeader,
} from "../../components/ui";
import {
  BUILT_IN_CATALOGS,
  SUGGESTED_CATALOGS,
  SuggestedCatalog,
} from "../../constants/discoverCatalogs";
import { useAppStore } from "../../store/useAppStore";
import { sanitizeUnsafeHtml } from "../../utils/common";
import {
  OPDSCatalog,
  OPDSEntry,
  OPDSFeed,
  OPDSLink,
  downloadEntryFile,
  fetchOPDSFeed,
  fetchWithCatalogAuth,
  getDownloadLinks,
  getLinkFormat,
  getNavigationLink,
  resolveSearchUrl,
  sortDownloadLinks,
} from "../../utils/opds/opdsClient";
import { plainText } from "../home/useHomeData";
import { saveCatalogBook, useCatalogBooks } from "../../utils/catalog/catalogStore";
import { isSameBook } from "../../utils/catalog/matching";
import "./discover.css";

type Auth = Pick<OPDSCatalog, "username" | "password"> | null;

const loadUserCatalogs = (): OPDSCatalog[] => {
  try {
    const map = ConfigService.getAllObjectConfig("opdsCatalogs") || {};
    const list = ConfigService.getAllListConfig("opdsCatalogList") || [];
    return list.map((id: string) => map[id]).filter(Boolean) as OPDSCatalog[];
  } catch {
    return [];
  }
};

const authOf = (catalog: OPDSCatalog | null): Auth =>
  catalog && (catalog.username || catalog.password)
    ? { username: catalog.username || "", password: catalog.password || "" }
    : null;

/** A catalog cover. Signed-in catalogs need the request to carry the login. */
const OPDSCover: React.FC<{
  entry: OPDSEntry;
  auth: Auth;
  large?: boolean;
}> = ({ entry, auth, large }) => {
  const url = (large ? entry.coverUrl : entry.thumbnailUrl) || entry.coverUrl;
  const [src, setSrc] = React.useState<string | undefined>(
    auth ? undefined : url || undefined
  );
  React.useEffect(() => {
    if (!auth || !url) {
      setSrc(url || undefined);
      return;
    }
    let blobUrl = "";
    let alive = true;
    fetchWithCatalogAuth(url, {}, auth)
      .then((r) => (r.ok ? r.blob() : Promise.reject()))
      .then((blob) => {
        blobUrl = URL.createObjectURL(blob);
        if (alive) setSrc(blobUrl);
      })
      .catch(() => alive && setSrc(undefined));
    return () => {
      alive = false;
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [url, auth?.username, auth?.password]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <BookCover
      src={src}
      title={entry.title}
      author={entry.authors[0]}
      width="100%"
    />
  );
};

interface FeedState {
  catalog: OPDSCatalog;
  stack: { url: string; title: string }[];
  feed: OPDSFeed | null;
  isLoading: boolean;
  isLoadingMore: boolean;
  error: string;
}

const emptyForm = { url: "", title: "", username: "", password: "" };

const Discover: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const handleMode = useAppStore((s) => s.handleMode);
  const importBookFunc = useAppStore((s) => s.book.importBookFunc);
  const isSearch = useAppStore((s) => s.manager.isSearch);

  const [userCatalogs, setUserCatalogs] = React.useState(loadUserCatalogs);
  const [view, setView] = React.useState<FeedState | null>(null);
  const [query, setQuery] = React.useState("");
  const [homeQuery, setHomeQuery] = React.useState("");
  const [selected, setSelected] = React.useState<OPDSEntry | null>(null);
  const [downloading, setDownloading] = React.useState("");
  const [added, setAdded] = React.useState<Set<string>>(() => new Set());
  const catalogBooks = useCatalogBooks();
  const [form, setForm] = React.useState<typeof emptyForm | null>(null);
  const [formHint, setFormHint] = React.useState("");
  const [isTesting, setIsTesting] = React.useState(false);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const viewRef = React.useRef(view);
  viewRef.current = view;

  React.useEffect(() => {
    handleMode("discover");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // The header search looks in the library.
  React.useEffect(() => {
    if (isSearch) {
      handleMode("home");
      navigate("/manager/home");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSearch]);

  const auth = authOf(view?.catalog || null);

  /** Loads a feed; `stack` is the trail that ends at it. */
  const showFeed = async (
    catalog: OPDSCatalog,
    stack: { url: string; title: string }[]
  ) => {
    const url = stack[stack.length - 1].url;
    setSelected(null);
    setView({
      catalog,
      stack,
      feed: null,
      isLoading: true,
      isLoadingMore: false,
      error: "",
    });
    scrollRef.current?.scrollTo({ top: 0 });
    try {
      const feed = await fetchOPDSFeed(url, authOf(catalog));
      setView((prev) =>
        prev && prev.stack === stack ? { ...prev, feed, isLoading: false } : prev
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setView((prev) =>
        prev && prev.stack === stack
          ? { ...prev, isLoading: false, error: msg }
          : prev
      );
    }
  };

  const openCatalog = (catalog: OPDSCatalog) =>
    showFeed(catalog, [{ url: catalog.url, title: catalog.title }]);

  const openEntry = (entry: OPDSEntry) => {
    if (!view) return;
    if (!entry.isNavigation) {
      setSelected(entry);
      return;
    }
    const link = getNavigationLink(entry);
    if (link) {
      showFeed(view.catalog, [
        ...view.stack,
        { url: link.href, title: entry.title },
      ]);
    }
  };

  const search = async (
    catalog: OPDSCatalog,
    stack: { url: string; title: string }[],
    feed: OPDSFeed | null,
    text: string
  ) => {
    if (!text.trim()) return;
    try {
      // The catalog's start page holds the search link.
      const source =
        feed && feed.searchTemplate
          ? feed
          : await fetchOPDSFeed(catalog.url, authOf(catalog));
      if (!source.searchTemplate) {
        toast.error(t("This catalog can't be searched"));
        return;
      }
      const url = await resolveSearchUrl(
        source.searchTemplate,
        text,
        catalog.url,
        authOf(catalog)
      );
      setQuery("");
      showFeed(catalog, [
        ...stack,
        { url, title: t("Search") + ": " + text.trim() },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      toast.error(t("Search failed") + ": " + msg);
    }
  };

  const loadMore = React.useCallback(async () => {
    const current = viewRef.current;
    if (!current?.feed || current.isLoading || current.isLoadingMore) return;
    const next = current.feed.links.find((l) => l.rel === "next");
    if (!next) return;
    const feedBefore = current.feed;
    setView((prev) => prev && { ...prev, isLoadingMore: true });
    try {
      const more = await fetchOPDSFeed(next.href, authOf(current.catalog));
      setView((prev) =>
        prev && prev.feed === feedBefore
          ? {
              ...prev,
              isLoadingMore: false,
              feed: {
                ...feedBefore,
                entries: feedBefore.entries.concat(more.entries),
                links: more.links,
              },
            }
          : prev
      );
    } catch (err) {
      setView((prev) => prev && { ...prev, isLoadingMore: false });
      const msg = err instanceof Error ? err.message : String(err);
      toast.error(t("Failed to load more") + ": " + msg);
    }
  }, [t]);

  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 400) loadMore();
  };

  const addToLibrary = async (entry: OPDSEntry, link: OPDSLink) => {
    if (downloading) return;
    setDownloading(link.href);
    const toastId = toast.loading(t("Downloading") + ": " + entry.title);
    try {
      const file = await downloadEntryFile(entry, link, auth);
      toast.dismiss(toastId);
      await importBookFunc(file);
      setAdded((prev) => new Set(prev).add(entry.id || entry.title));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      toast.error(t("Import failed") + ": " + msg, { id: toastId });
    } finally {
      setDownloading("");
    }
  };

  // Catalog management
  const saveCatalog = () => {
    if (!form || !form.url.trim()) {
      toast.error(t("Please enter a valid URL"));
      return;
    }
    const id = Date.now() + "";
    const catalog: OPDSCatalog = {
      id,
      title: form.title.trim() || form.url.trim(),
      url: form.url.trim(),
      username: form.username.trim(),
      password: form.password,
    };
    ConfigService.setObjectConfig(id, catalog, "opdsCatalogs");
    ConfigService.setListConfig(id, "opdsCatalogList");
    setUserCatalogs(loadUserCatalogs());
    setForm(null);
    toast.success(t("Added successfully"));
  };
  const testCatalog = async () => {
    if (!form || !form.url.trim()) {
      toast.error(t("Please enter a valid URL"));
      return;
    }
    setIsTesting(true);
    try {
      await fetchOPDSFeed(
        form.url.trim(),
        authOf({ ...form, id: "", url: form.url.trim() })
      );
      toast.success(t("Connection successful"));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      toast.error(t("Connection failed") + ": " + msg);
    } finally {
      setIsTesting(false);
    }
  };
  const removeCatalog = (catalog: OPDSCatalog) => {
    ConfigService.deleteObjectConfig(catalog.id, "opdsCatalogs");
    ConfigService.deleteListConfig(catalog.id, "opdsCatalogList");
    setUserCatalogs(loadUserCatalogs());
  };
  const startAdding = (suggested?: SuggestedCatalog) => {
    setForm(
      suggested
        ? { ...emptyForm, url: suggested.url, title: suggested.title }
        : { ...emptyForm }
    );
    setFormHint(suggested?.signInHint || "");
  };

  // Close the book sheet with Escape.
  React.useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSelected(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  const gutenberg = BUILT_IN_CATALOGS[0];
  const suggestions = SUGGESTED_CATALOGS.filter(
    (s) => !userCatalogs.some((c) => c.url === s.url)
  );

  const renderCatalogCard = (
    catalog: OPDSCatalog,
    description: string,
    actions?: React.ReactNode
  ) => (
    <li key={catalog.id} className="discover-catalog">
      <span className="discover-catalog__mark" aria-hidden="true">
        {catalog.title.trim().charAt(0).toUpperCase() || "?"}
      </span>
      <div className="discover-catalog__text">
        <h3 className="discover-catalog__title">{catalog.title}</h3>
        <p className="discover-catalog__desc">{description}</p>
      </div>
      <div className="discover-catalog__actions">{actions}</div>
    </li>
  );

  const renderHome = () => (
    <>
      <header className="discover__header">
        <p className="discover__eyebrow">{t("Discover")}</p>
        <h1 className="discover__title">{t("Find your next book")}</h1>
        <p className="discover__summary">
          {t(
            "Free catalogs of public-domain books. Anything you add goes straight into your library."
          )}
        </p>
        <form
          className="discover-search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            search(
              gutenberg,
              [{ url: gutenberg.url, title: gutenberg.title }],
              null,
              homeQuery
            );
          }}
        >
          <Icon name="search" size={18} />
          <input
            type="search"
            className="discover-search__input"
            placeholder={t("Search Project Gutenberg by title or author")}
            aria-label={t("Search Project Gutenberg by title or author")}
            value={homeQuery}
            onChange={(e) => setHomeQuery(e.target.value)}
          />
          <Button type="submit" size="sm" disabled={!homeQuery.trim()}>
            {t("Search")}
          </Button>
        </form>
      </header>

      <section>
        <SectionHeader level={2} title={t("Catalogs")} />
        <ul className="discover-catalogs">
          {BUILT_IN_CATALOGS.map((c) =>
            renderCatalogCard(
              c,
              t(c.description),
              <Button
                variant="secondary"
                size="sm"
                icon="arrow-right"
                iconPosition="end"
                onClick={() => openCatalog(c)}
              >
                {t("Browse")}
              </Button>
            )
          )}
          {userCatalogs.map((c) =>
            renderCatalogCard(
              c,
              c.username ? t("Signed in as {{name}}", { name: c.username }) : c.url,
              <>
                <IconButton
                  icon="trash"
                  size="sm"
                  label={t("Remove {{name}}", { name: c.title })}
                  onClick={() => removeCatalog(c)}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  icon="arrow-right"
                  iconPosition="end"
                  onClick={() => openCatalog(c)}
                >
                  {t("Browse")}
                </Button>
              </>
            )
          )}
        </ul>
      </section>

      {suggestions.length > 0 && (
        <section>
          <SectionHeader
            level={2}
            title={t("More catalogs")}
            subtitle={t("These need an account with the catalog.")}
          />
          <ul className="discover-catalogs">
            {suggestions.map((s) =>
              renderCatalogCard(
                s,
                t(s.description),
                <Button
                  variant="quiet"
                  size="sm"
                  icon="plus"
                  onClick={() => startAdding(s)}
                >
                  {t("Add")}
                </Button>
              )
            )}
          </ul>
        </section>
      )}

      <section className="discover-add">
        {form ? (
          <form
            className="discover-form"
            onSubmit={(e) => {
              e.preventDefault();
              saveCatalog();
            }}
          >
            <h2 className="discover-form__title">{t("Add an OPDS catalog")}</h2>
            {formHint && <p className="discover-form__hint">{t(formHint)}</p>}
            <div className="discover-form__grid">
              <label className="discover-field discover-field--wide">
                <span>{t("OPDS Catalog URL")}</span>
                <input
                  type="url"
                  required
                  autoFocus
                  value={form.url}
                  placeholder="https://"
                  onChange={(e) => setForm({ ...form, url: e.target.value })}
                />
              </label>
              <label className="discover-field discover-field--wide">
                <span>
                  {t("Catalog Name")} ({t("Optional")})
                </span>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </label>
              <label className="discover-field">
                <span>
                  {t("Username")} ({t("Optional")})
                </span>
                <input
                  type="text"
                  autoComplete="username"
                  value={form.username}
                  onChange={(e) =>
                    setForm({ ...form, username: e.target.value })
                  }
                />
              </label>
              <label className="discover-field">
                <span>
                  {t("Password")} ({t("Optional")})
                </span>
                <input
                  type="password"
                  autoComplete="current-password"
                  value={form.password}
                  onChange={(e) =>
                    setForm({ ...form, password: e.target.value })
                  }
                />
              </label>
            </div>
            <div className="discover-form__actions">
              <Button
                type="button"
                variant="quiet"
                size="sm"
                onClick={testCatalog}
                disabled={isTesting}
              >
                {isTesting ? t("Testing...") : t("Test connection")}
              </Button>
              <span className="discover-form__spacer" />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setForm(null)}
              >
                {t("Cancel")}
              </Button>
              <Button type="submit" size="sm">
                {t("Add")}
              </Button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            className="discover-add__button"
            onClick={() => startAdding()}
          >
            <Icon name="plus" size={18} />
            <span>
              <strong>{t("Add an OPDS catalog")}</strong>
              <span>
                {t("Calibre, Kavita, Komga and other servers share books this way.")}
              </span>
            </span>
          </button>
        )}
      </section>
    </>
  );

  const renderFeed = (state: FeedState) => {
    const { catalog, stack, feed, isLoading, isLoadingMore, error } = state;
    const folders = feed ? feed.entries.filter((e) => e.isNavigation) : [];
    const books = feed ? feed.entries.filter((e) => !e.isNavigation) : [];
    const hasNext = !!feed?.links.some((l) => l.rel === "next");
    const title = stack[stack.length - 1].title;
    return (
      <>
        <div className="discover-feedbar">
          <IconButton
            icon="chevron-left"
            label={t("Back")}
            onClick={() =>
              stack.length > 1
                ? showFeed(catalog, stack.slice(0, -1))
                : setView(null)
            }
          />
          <nav className="discover-crumbs" aria-label={t("Breadcrumb")}>
            <ol>
              <li>
                <button type="button" onClick={() => setView(null)}>
                  {t("Discover")}
                </button>
              </li>
              {stack.map((item, index) => (
                <li key={index}>
                  {index === stack.length - 1 ? (
                    <span aria-current="page">{item.title}</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => showFeed(catalog, stack.slice(0, index + 1))}
                    >
                      {item.title}
                    </button>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        </div>

        <header className="discover-feed__header">
          <h1 className="discover-feed__title">{title}</h1>
          {(feed?.searchTemplate || stack.length === 1) && (
            <form
              className="discover-search discover-search--compact"
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                search(catalog, stack.slice(0, 1), feed, query);
              }}
            >
              <Icon name="search" size={16} />
              <input
                type="search"
                className="discover-search__input"
                placeholder={t("Search {{name}}", { name: catalog.title })}
                aria-label={t("Search {{name}}", { name: catalog.title })}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </form>
          )}
        </header>

        {isLoading && (
          <ul className="discover-grid" aria-busy="true" aria-label={t("Loading")}>
            {Array.from({ length: 12 }, (_, i) => (
              <li key={i} className="discover-skeleton">
                <span className="discover-skeleton__cover" />
                <span className="discover-skeleton__line" />
                <span className="discover-skeleton__line discover-skeleton__line--short" />
              </li>
            ))}
          </ul>
        )}

        {!isLoading && error && (
          <div className="discover-message" role="alert">
            <p className="discover-message__title">
              {t("This catalog couldn't be loaded")}
            </p>
            <p className="discover-message__detail">{error}</p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => showFeed(catalog, stack)}
            >
              {t("Try again")}
            </Button>
          </div>
        )}

        {!isLoading && !error && feed && feed.entries.length === 0 && (
          <div className="discover-message">
            <p className="discover-message__title">{t("Nothing here")}</p>
            <p className="discover-message__detail">
              {t("Try another search or go back.")}
            </p>
          </div>
        )}

        {!isLoading && !error && folders.length > 0 && (
          <ul className="discover-folders">
            {folders.map((entry, index) => (
              <li key={entry.id || index}>
                <button
                  type="button"
                  className="discover-folder"
                  onClick={() => openEntry(entry)}
                >
                  <span className="discover-folder__text">
                    <span className="discover-folder__title">{entry.title}</span>
                    {entry.summary && (
                      <span className="discover-folder__desc">
                        {plainText(entry.summary)}
                      </span>
                    )}
                  </span>
                  <Icon name="chevron-right" size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}

        {!isLoading && !error && books.length > 0 && (
          <ul className="discover-grid">
            {books.map((entry, index) => (
              <li key={(entry.id || "") + index}>
                <button
                  type="button"
                  className="discover-book"
                  onClick={() => openEntry(entry)}
                >
                  <span className="discover-book__cover">
                    <OPDSCover entry={entry} auth={auth} />
                    {added.has(entry.id || entry.title) && (
                      <span className="discover-book__badge">
                        <Icon name="check" size={12} />
                        {t("In library")}
                      </span>
                    )}
                  </span>
                  <span className="discover-book__title">{entry.title}</span>
                  {entry.authors.length > 0 && (
                    <span className="discover-book__author">
                      {entry.authors.join(", ")}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}

        {!isLoading && !error && hasNext && (
          <div className="discover-more">
            <Button
              variant="secondary"
              size="sm"
              onClick={loadMore}
              disabled={isLoadingMore}
            >
              {isLoadingMore ? t("Loading") + "…" : t("Load more")}
            </Button>
          </div>
        )}
      </>
    );
  };

  const renderSheet = (entry: OPDSEntry) => {
    const links = sortDownloadLinks(getDownloadLinks(entry));
    const [primary, ...others] = links;
    const isAdded = added.has(entry.id || entry.title);
    const author = entry.authors.join(", ");
    const listed = catalogBooks.find((record) =>
      isSameBook(record, { title: entry.title, author })
    );
    const wantToRead = () => {
      saveCatalogBook({
        title: entry.title,
        author,
        publisher: entry.publisher || undefined,
        year: entry.pubDate ? entry.pubDate.slice(0, 4) : undefined,
        subjects: entry.categories.length ? entry.categories.slice(0, 6) : undefined,
        // Covers behind a login can't be shown outside the catalog.
        cover: auth ? undefined : entry.coverUrl || entry.thumbnailUrl || undefined,
        status: "want",
        copies: [],
        source: "discover",
        sourceId: entry.id || undefined,
      });
      toast.success(t("Added to Wishlist"));
    };
    const meta: [string, string][] = (
      [
        ["Publisher", entry.publisher],
        ["Language", entry.language],
        ["Published", entry.pubDate ? entry.pubDate.slice(0, 10) : ""],
        ["Subjects", entry.categories.slice(0, 6).join(" · ")],
        ["Rights", entry.rights],
      ] as [string, string][]
    ).filter(([, v]) => v);
    return (
      <div className="discover-sheet-layer">
        <div
          className="discover-sheet-backdrop"
          onClick={() => setSelected(null)}
        />
        <aside
          className="discover-sheet"
          role="dialog"
          aria-modal="true"
          aria-labelledby="discover-sheet-title"
        >
          <div className="discover-sheet__close">
            <IconButton
              icon="close"
              label={t("Close")}
              onClick={() => setSelected(null)}
              autoFocus
            />
          </div>
          <div className="discover-sheet__hero">
            <div className="discover-sheet__cover">
              <OPDSCover entry={entry} auth={auth} large />
            </div>
            <div className="discover-sheet__heading">
              <h2 id="discover-sheet-title" className="discover-sheet__title">
                {entry.title}
              </h2>
              {entry.authors.length > 0 && (
                <p className="discover-sheet__author">
                  {entry.authors.join(", ")}
                </p>
              )}
              <div className="discover-sheet__actions">
                {primary ? (
                  <Button
                    icon={isAdded ? "check" : "plus"}
                    onClick={() => addToLibrary(entry, primary)}
                    disabled={!!downloading}
                  >
                    {downloading === primary.href
                      ? t("Adding…")
                      : isAdded
                      ? t("Added to library")
                      : t("Add to library")}
                  </Button>
                ) : (
                  <p className="discover-sheet__note">
                    {t("No download in a format this app can open.")}
                  </p>
                )}
                <Button
                  variant="secondary"
                  icon={listed ? "check" : "bookmark"}
                  onClick={wantToRead}
                  disabled={!!listed}
                >
                  {listed
                    ? listed.status === "want"
                      ? t("In wishlist")
                      : t("Already read")
                    : t("Want to read")}
                </Button>
                {primary && (
                  <span className="discover-sheet__format">
                    {getLinkFormat(primary).toUpperCase()}
                  </span>
                )}
              </div>
              {others.length > 0 && (
                <div className="discover-sheet__others">
                  <span>{t("Other formats")}:</span>
                  {others.map((link) => (
                    <button
                      key={link.href}
                      type="button"
                      className="discover-sheet__chip"
                      onClick={() => addToLibrary(entry, link)}
                      disabled={!!downloading}
                      title={link.title || undefined}
                    >
                      {getLinkFormat(link).toUpperCase()}
                      {link.title ? ` · ${link.title}` : ""}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          {entry.summary && (
            <div className="discover-sheet__desc">
              {Parser(sanitizeUnsafeHtml(entry.summary))}
            </div>
          )}
          {meta.length > 0 && (
            <dl className="discover-sheet__meta">
              {meta.map(([label, value]) => (
                <div key={label}>
                  <dt>{t(label)}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </aside>
      </div>
    );
  };

  return (
    <div className="discover" ref={scrollRef} onScroll={view ? onScroll : undefined}>
      <div className="discover__inner">{view ? renderFeed(view) : renderHome()}</div>
      {selected && renderSheet(selected)}
    </div>
  );
};

export default Discover;
