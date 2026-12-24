import { lazy, Suspense, useEffect } from "react";
import {
  HashRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useParams,
} from "react-router-dom";
import TitleBar from "../components/titleBar";
import { changeLanguage } from "../i18n";
import Manager from "../pages/manager";
import Reader from "../pages/openReader";
import { ConfigService } from "../utils/core";
import { pickLanguage, readSavedLanguage } from "../utils/language";

const UiPreview = import.meta.env.DEV
  ? lazy(() => import("../pages/uiPreview"))
  : null;

const languageFiles = Object.keys(
  import.meta.glob("../assets/locales/*.json")
).map((path) => path.replace(/^.*\/|\.json$/g, ""));

const useAppLanguage = () => {
  useEffect(() => {
    let code = readSavedLanguage(ConfigService.getReaderConfig("lang"));
    if (!code) {
      code = pickLanguage(navigator.language, languageFiles);
      ConfigService.setReaderConfig("lang", code);
    }
    changeLanguage(code);
  }, []);
};

/** Links of the old reader: "/epub/<key>?…". */
const OldReaderLink = () => {
  const { key = "" } = useParams();
  const { search } = useLocation();
  return <Navigate to={{ pathname: `/read/${key}`, search }} replace />;
};

const AppRouter = () => {
  useAppLanguage();
  return (
    <HashRouter>
      <TitleBar />
      <Routes>
        <Route path="/manager/*" element={<Manager />} />
        <Route path="/read/:key" element={<Reader />} />
        <Route path="/stats" element={<Navigate to="/manager/stats" replace />} />
        {UiPreview && (
          <Route
            path="/ui-preview"
            element={
              <Suspense fallback={null}>
                <UiPreview />
              </Suspense>
            }
          />
        )}
        <Route path="/:format/:key" element={<OldReaderLink />} />
        <Route
          path="*"
          element={<Navigate to="/manager/dashboard" replace />}
        />
      </Routes>
    </HashRouter>
  );
};

export default AppRouter;
