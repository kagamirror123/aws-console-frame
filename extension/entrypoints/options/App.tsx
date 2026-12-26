import icon from "../../../assets/icon.svg";
import { useEffect, useState } from "react";
import { LANGUAGES, setLanguage, t, type Language } from "@/lib/i18n";
import { loadAll, saveLanguage, watchStorage, type KnownAccount, type Look } from "@/lib/store";
import { Accounts } from "./Accounts";
import { Groups } from "./Groups";
import { LookSettings } from "./Look";

function LanguagePicker({ language }: { language: Language }) {
  return (
    <fieldset className="language">
      <legend className="sr-only">{t("language")}</legend>
      {(Object.keys(LANGUAGES) as Language[]).map((value) => (
        <label key={value} lang={value}>
          <input
            type="radio"
            name="language"
            checked={language === value}
            onChange={() => void saveLanguage(value)}
          />
          <span>{LANGUAGES[value]}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function App() {
  const [state, setState] = useState<{ look: Look; accounts: KnownAccount[] } | null>(null);

  /** 見本に出している区分。色や語に触れると、その区分に変わる */
  const [previewed, setPreviewed] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      const next = await loadAll();
      setLanguage(next.look.language);
      document.documentElement.lang = next.look.language;
      setState(next);
    };
    void load();
    // コンソール側で付け替えた内容も、開いたままの設定画面に出す
    return watchStorage(() => void load());
  }, []);

  if (state === null) return null;
  const { look, accounts } = state;
  return (
    <main>
      <header>
        <h1>
          <img src={icon} alt="" />
          AWS Console Frame
        </h1>
        <LanguagePicker language={look.language} />
      </header>
      <LookSettings look={look} previewed={previewed} onPreview={setPreviewed} />
      <Groups look={look} onTouch={setPreviewed} />
      <Accounts accounts={accounts} groups={look.groups} />
      {"modelContext" in document && (
        <section>
          <h2>{t("optionsAgent")}</h2>
          <p>{t("optionsAgentHint")}</p>
        </section>
      )}
      <p>{t("optionsPrivacy")}</p>
    </main>
  );
}
