import React from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import {
  BookCard,
  BookCover,
  BookRail,
  Button,
  ProgressBar,
  SectionHeader,
} from "../../components/ui";
import BookModel from "../../models/Book";
import { useAppStore } from "../../store/useAppStore";
import BookUtil from "../../utils/file/bookUtil";
import { vexPromptAsync } from "../../utils/ui/dialogs";
import {
  PHONE_QUERY,
  SIDE_COLUMN_QUERY,
  useMediaQuery,
} from "../../utils/hooks/useMediaQuery";
import ReadingOverview from "../readingOverview";
import { plainText, useBookDetails, useHomeData } from "./useHomeData";
import "./home.css";
import { getShownDateLocale } from "../../utils/dateLocale";

const greetingKey = (hour: number) =>
  hour < 5
    ? "Good evening"
    : hour < 12
    ? "Good morning"
    : hour < 18
    ? "Good afternoon"
    : "Good evening";

const Home: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const hasSideColumn = useMediaQuery(SIDE_COLUMN_QUERY);
  const books = useAppStore((s) => s.manager.books);
  const handleReadingBook = useAppStore((s) => s.handleReadingBook);
  const handleDetailDialog = useAppStore((s) => s.handleDetailDialog);
  const handleMode = useAppStore((s) => s.handleMode);
  const handleShelf = useAppStore((s) => s.handleShelf);
  const isSearch = useAppStore((s) => s.manager.isSearch);
  const data = useHomeData(books);

  // Mark Home as the active page in the navigation.
  React.useEffect(() => {
    handleMode("dashboard");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Search results are shown in the library list.
  React.useEffect(() => {
    if (isSearch) {
      handleMode("home");
      navigate("/manager/home");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSearch]);

  const shownKeys = [
    ...(data.featured ? [data.featured] : []),
    ...data.continueReading,
    ...data.recentlyAdded,
    ...data.shelves.flatMap((s) => s.keys.slice(0, 3)),
  ];
  const { books: records, covers } = useBookDetails(shownKeys);
  // Records still loading are left out rather than shown without a title.
  const loaded = (keys: string[]) =>
    keys.map((k) => records[k]).filter((b): b is BookModel => !!b);

  const openBook = (book: BookModel) => {
    handleReadingBook(book);
    BookUtil.redirectBook(book);
  };
  const showDetails = (book: BookModel) => {
    handleReadingBook(book);
    handleDetailDialog(true);
  };
  const goLibrary = (mode: string, shelf = "") => {
    handleShelf(shelf);
    handleMode(mode);
    navigate(`/manager/${mode}`);
  };
  const importBooks = () => {
    const input = document.querySelector<HTMLInputElement>(
      ".import-from-local input[type=file]"
    );
    input?.click();
  };

  const now = new Date();
  const dateLine = new Intl.DateTimeFormat(getShownDateLocale(), {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(now);
  const todayMinutes = Math.round(data.todaySeconds / 60);
  const featured = data.featured ? records[data.featured] : undefined;
  const description = featured ? plainText(featured.description) : "";
  const pct = Math.round(data.featuredProgress * 100);

  const greeting = (
    <header className="home__greeting">
      <p className="home__date">{dateLine}</p>
      <h1 className="home__title">{t(greetingKey(now.getHours()))}</h1>
      {data.totalBooks > 0 && (
        <p className="home__summary">
          {todayMinutes > 0
            ? t("You have read {{count}} minutes today.", { count: todayMinutes })
            : t("No reading yet today. A few pages is a good start.")}
        </p>
      )}
    </header>
  );

  if (!books || books.length === 0) {
    return (
      <div className="home">
        <div className="home__inner home__inner--empty">
          {greeting}
          <section className="home__empty">
            <h2 className="home__empty-title">{t("Your library is empty")}</h2>
            <p className="home__empty-text">
              {t(
                "Import books from this device, or browse free catalogs of public-domain classics."
              )}
            </p>
            <div className="home__actions">
              <Button icon="plus" onClick={importBooks}>
                {t("Import books")}
              </Button>
              <Button variant="secondary" icon="compass" onClick={() => goLibrary("discover")}>
                {t("Browse catalogs")}
              </Button>
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="home">
      <div className="home__inner">
        <div className="home__main">
          {greeting}

          {featured && (
            <section className="home__featured" aria-labelledby="home-featured-title">
              <button
                type="button"
                className="home__featured-cover"
                onClick={() => openBook(featured)}
                aria-label={t("Continue reading") + ": " + featured.name}
              >
                <BookCover
                  src={covers[featured.key]}
                  title={featured.name}
                  author={featured.author}
                  width={isPhone ? 112 : 176}
                />
              </button>
              <div className="home__featured-info">
                <p className="home__eyebrow">
                  {pct > 0 ? t("Continue reading") : t("Start reading")}
                </p>
                <h2 className="home__featured-title" id="home-featured-title">
                  {featured.name}
                </h2>
                {featured.author && (
                  <p className="home__featured-author">{featured.author}</p>
                )}
                {description && !isPhone && (
                  <p className="home__featured-desc">{description}</p>
                )}
                {pct > 0 && (
                  <ProgressBar
                    value={data.featuredProgress}
                    label={t("Reading progress")}
                    showValue
                    className="home__featured-progress"
                  />
                )}
                <div className="home__actions">
                  <Button
                    icon="arrow-right"
                    iconPosition="end"
                    onClick={() => openBook(featured)}
                  >
                    {pct > 0 ? t("Continue reading") : t("Start reading")}
                  </Button>
                  <Button variant="secondary" onClick={() => showDetails(featured)}>
                    {t("Details")}
                  </Button>
                </div>
              </div>
            </section>
          )}

          {data.continueReading.length > 0 && (
            <section className="home__section">
              <SectionHeader title={t("In progress")} />
              <BookRail label={t("In progress")}>
                {loaded(data.continueReading).map((b) => (
                  <BookCard
                    key={b.key}
                    title={b.name}
                    author={b.author}
                    cover={covers[b.key]}
                    progress={data.progressOf(b.key)}
                    progressLabel={t("Reading progress")}
                    width={isPhone ? 112 : 136}
                    onOpen={() => openBook(b)}
                  />
                ))}
              </BookRail>
            </section>
          )}

          {isPhone && <ReadingOverview />}

          <section className="home__section">
            <SectionHeader
              title={t("Recently added")}
              actionLabel={t("See all")}
              onAction={() => goLibrary("home")}
            />
            <BookRail label={t("Recently added")}>
              {loaded(data.recentlyAdded).map((b) => (
                <BookCard
                  key={b.key}
                  title={b.name}
                  author={b.author}
                  cover={covers[b.key]}
                  width={isPhone ? 112 : 136}
                  onOpen={() => openBook(b)}
                />
              ))}
            </BookRail>
          </section>

          {data.shelves.length > 0 && (
            <section className="home__section">
              <SectionHeader title={t("Your shelves")} />
              <ul className="home__shelves">
                {data.shelves.map((shelf) => (
                  <li key={shelf.name}>
                    <button
                      type="button"
                      className="home__shelf"
                      onClick={() => goLibrary("shelf", shelf.name)}
                    >
                      <span className="home__shelf-stack" aria-hidden="true">
                        {loaded(shelf.keys.slice(0, 3)).map((b) => (
                          <BookCover
                            key={b.key}
                            src={covers[b.key]}
                            title={b.name}
                            author={b.author}
                            width={64}
                          />
                        ))}
                      </span>
                      <span className="home__shelf-name">{t(shelf.name)}</span>
                      <span className="home__shelf-count">
                        {t("{{count}} books", { count: shelf.keys.length })}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {!isPhone && !hasSideColumn && <ReadingOverview />}
      </div>
    </div>
  );
};

export default Home;
