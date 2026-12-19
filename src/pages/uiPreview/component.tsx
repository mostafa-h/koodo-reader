import React, { useMemo, useState } from "react";
import {
  BookCard,
  BookCover,
  BookRail,
  Button,
  Chip,
  IconButton,
  MiniCalendar,
  ProgressBar,
  ProgressRing,
  SectionHeader,
  StatTile,
  toDayKey,
} from "../../components/ui";
import { sampleBooks } from "../../constants/sampleBooks";
import "./uiPreview.css";

// Development-only gallery of the shared UI components (route: #/ui-preview).

const fakeReadingTime = () => {
  const out: Record<string, number> = {};
  const d = new Date();
  for (let i = 0; i < 40; i++) {
    const day = new Date(d);
    day.setDate(d.getDate() - i);
    const r = Math.sin(i * 1.7) * 0.5 + 0.5;
    if (r > 0.3) out[toDayKey(day)] = Math.round(r * 4200);
  }
  return out;
};

const UiPreview: React.FC = () => {
  const [dark, setDark] = useState(
    document.documentElement.dataset.theme === "dark"
  );
  const [chip, setChip] = useState("All");
  const readingTime = useMemo(fakeReadingTime, []);
  const toggleTheme = () => {
    const next = !dark;
    document.documentElement.dataset.theme = next ? "dark" : "light";
    setDark(next);
  };
  const reading = sampleBooks.filter((b) => b.progress !== undefined);

  return (
    <div className="ui-preview">
      <header className="ui-preview__bar">
        <span className="ui-preview__brand">UI components</span>
        <Button variant="secondary" size="sm" onClick={toggleTheme}>
          {dark ? "Light theme" : "Dark theme"}
        </Button>
      </header>

      <main className="ui-preview__main">
        <section>
          <SectionHeader level={1} title="Good evening" subtitle="Typography: DM Serif Display, DM Sans and Lora" />
          <p className="ui-preview__reading">
            It was a bright cold day in April, and the reading lamp hummed. This
            paragraph is set in Lora, the reading face, at 18px with a 1.6 line
            height, to check comfort for long passages of text.
          </p>
        </section>

        <section>
          <SectionHeader title="Buttons" />
          <div className="ui-preview__row">
            <Button icon="arrow-right" iconPosition="end">Continue reading</Button>
            <Button variant="secondary">Add to shelf</Button>
            <Button variant="quiet" icon="plus">New shelf</Button>
            <Button size="sm">Small</Button>
            <Button size="lg">Large</Button>
            <Button disabled>Disabled</Button>
          </div>
          <div className="ui-preview__row">
            <IconButton icon="search" label="Search" />
            <IconButton icon="bookmark" label="Bookmark" active />
            <IconButton icon="settings" label="Settings" />
            <IconButton icon="more" label="More" disabled />
          </div>
          <div className="ui-preview__row">
            {["All", "Reading", "Finished", "Want to read"].map((c) => (
              <Chip key={c} selected={chip === c} onClick={() => setChip(c)}>
                {c}
              </Chip>
            ))}
          </div>
        </section>

        <section>
          <SectionHeader title="Progress and statistics" />
          <div className="ui-preview__grid">
            <div className="ui-preview__stack">
              <ProgressBar value={0.42} label="Middlemarch progress" showValue />
              <ProgressBar value={0.73} label="Mrs Dalloway progress" size="thin" showValue />
            </div>
            <div className="ui-preview__row">
              <ProgressRing value={0.42} label="Middlemarch progress" />
              <ProgressRing value={0.68} label="Yearly goal" size={72}>17/25</ProgressRing>
            </div>
            <div className="ui-preview__stats">
              <StatTile icon="clock" label="This week" value="4h 20" unit="min" hint="+35 min vs last week" />
              <StatTile icon="flame" label="Streak" value={12} unit="days" />
              <StatTile label="Books finished" value={17} hint="Goal: 25 this year" />
            </div>
          </div>
        </section>

        <section>
          <SectionHeader title="Covers" subtitle="Generated typographic covers; a real image keeps its own ratio; a broken image falls back" />
          <div className="ui-preview__covers">
            {sampleBooks.slice(0, 6).map((b) => (
              <BookCover key={b.key} title={b.title} author={b.author} width={120} standalone />
            ))}
            <BookCover src="./assets/icon.png" title="Square image" width={120} standalone />
            <BookCover src="./missing-cover.jpg" title="Broken link" author="Falls back" width={120} standalone />
          </div>
        </section>

        <section>
          <SectionHeader title="Continue reading" actionLabel="See all" onAction={() => {}} />
          <BookRail label="Continue reading">
            {reading.map((b) => (
              <BookCard key={b.key} title={b.title} author={b.author} progress={b.progress} width={150} />
            ))}
          </BookRail>
        </section>

        <section>
          <SectionHeader title="Recently added" actionLabel="See all" onAction={() => {}} />
          <BookRail label="Recently added">
            {sampleBooks.map((b) => (
              <BookCard key={b.key} title={b.title} author={b.author} />
            ))}
            <BookCard title="Square image" author="Aspect ratio test" cover="./assets/icon.png" />
          </BookRail>
        </section>

        <section className="ui-preview__grid">
          <div>
            <SectionHeader level={3} title="Reading calendar" />
            <MiniCalendar readingTime={readingTime} onSelectDay={() => {}} />
          </div>
          <div>
            <SectionHeader level={3} title="This week (phone)" />
            <MiniCalendar readingTime={readingTime} variant="week" />
          </div>
        </section>
      </main>
    </div>
  );
};

export default UiPreview;
