import {
  AdsComponentManager,
  ContentWrapper,
  Footer,
  Giveaway,
  Navbar,
  NavbarTabs,
  PageErrorBoundary,
  PageMessage,
  Spinner,
} from "./components";
// Pages use each other's styles (e.g. .block-highlight), so all of them are loaded up front,
// in this order, even though the pages themselves are lazy.
import "./pages/AccountsPage/style.scss";
import "./pages/ProfilePage/style.scss";
import "./pages/StygianHistoryPage/share.scss";
import "./pages/LeaderboardsPage/style.scss";
import "./pages/StygianLbPage/style.scss";
import "./pages/StygianClearsPage/style.scss";
import "./pages/FAQPage/style.scss";
import "./pages/DashboardPage/style.scss";
import "./pages/PrivacyPolicy/style.scss";
import "./pages/SettingsPage/style.scss";

import { BASENAME, IS_PRODUCTION, MAINTENANCE_MODE } from "./utils/maybeEnv";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import React, { Suspense, lazy, useEffect } from "react";
import { clearFiltersFromLS, domainRedirect } from "./utils/helpers";

import { AdProviderContextProvider } from "./context/AdProvider/AdProviderContext";
import { HoverElementContextProvider } from "./context/HoverElement/HoverElementContext";
import { LastProfilesContextProvider } from "./context/LastProfiles/LastProfilesContext";
import { SessionDataContextProvider } from "./context/SessionData/SessionDataContext";
import { SettingsContextProvider } from "./context/SettingsProvider/SettingsProvider";
import { TitleContextProvider } from "./context/TitleProvider/TitleProviderContext";
import { TranslationContextProvider } from "./context/TranslationProvider/TranslationProviderContext";
import axios from "axios";

// import { QueryClient, QueryClientProvider } from "react-query";

// every page is downloaded when it is first opened
const lazyPage = <Name extends string>(
  load: () => Promise<Record<Name, React.ComponentType<any>>>,
  name: Name,
) => lazy(async () => ({ default: (await load())[name] }));

const ArtifactsPage = lazyPage(() => import("./pages/ArtifactsPage"), "ArtifactsPage");
const BuildsPage = lazyPage(() => import("./pages/BuildsPage"), "BuildsPage");
const AccountsPage = lazyPage(() => import("./pages/AccountsPage"), "AccountsPage");
const ProfilePage = lazyPage(() => import("./pages/ProfilePage"), "ProfilePage");
const LeaderboardsPage = lazyPage(() => import("./pages/LeaderboardsPage"), "LeaderboardsPage");
const StygianLbPage = lazyPage(() => import("./pages/StygianLbPage"), "StygianLbPage");
const StygianClearsPage = lazyPage(() => import("./pages/StygianClearsPage"), "StygianClearsPage");
const CategorySelectionPage = lazyPage(
  () => import("./pages/CategorySelectionPage"),
  "CategorySelectionPage",
);
const FAQPage = lazyPage(() => import("./pages/FAQPage"), "FAQPage");
const DashboardPage = lazyPage(() => import("./pages/DashboardPage"), "DashboardPage");
const PrivacyPolicyPage = lazyPage(() => import("./pages/PrivacyPolicy"), "PrivacyPolicyPage");
const SettingsPage = lazyPage(() => import("./pages/SettingsPage"), "SettingsPage");

const getApiBaseURL = () => {
  const hostname = IS_PRODUCTION ? window.location.hostname : "development";

  return {
    // local endpoint
    development: "http://localhost:80",

    // prod endpoint
    localhost: "https://akasha.cv",
    "mimee.ovh": "https://akasha.cv",
    "akasha.cv": "https://akasha.cv",
    "dev.akasha.cv": "https://akasha.cv",

    // ovh & hetzner split
    "ovh.akasha.cv": "https://ovh.akasha.cv",
    "hetzner.akasha.cv": "https://hetzner.akasha.cv",
  }[hostname];
};

axios.defaults.baseURL = getApiBaseURL();
axios.defaults.withCredentials = true;

// Add a request interceptor
axios.interceptors.request.use(
  (config) => {
    // Do something before request is sent
    // console.log(config.url)
    return config;
  },
  (error) => {
    // Do something with request error
    return Promise.reject(error);
  },
);

// Add a response interceptor
axios.interceptors.response.use(
  (response) => {
    // Any status code that lie within the range of 2xx cause this function to trigger
    // console.log(response?.config?.url, response.status, response.statusText);
    return response;
  },
  (error) => {
    // Any status codes that falls outside the range of 2xx cause this function to trigger
    // const response = error.response;
    // if (response?.config?.url) {
    //   console.log(response?.config?.url, response.status, response.statusText);
    // } else {
    //   console.log(error?.message, "-", error?.config?.url)
    // }
    return Promise.reject(error);
  },
);

// const queryClient = new QueryClient({
//   defaultOptions: {
//     queries: {
//       staleTime: 1000 * 30, // 30s
//     },
//   },
// });

const appRoutes: {
  path: string;
  Element: React.ComponentType<any>;
  props?: any;
}[] = [
  { path: "/", Element: DashboardPage },
  { path: "/faq", Element: FAQPage },
  { path: "/artifacts", Element: ArtifactsPage },
  { path: "/builds", Element: BuildsPage },
  { path: "/profiles", Element: AccountsPage },
  { path: "/profile/:uid", Element: ProfilePage },
  // { path: "/u/:uid", Element: ProfilePage },
  { path: "/leaderboards", Element: CategorySelectionPage },
  { path: "/leaderboards/stygian/", Element: StygianLbPage },
  { path: "/leaderboards/stygian/:version", Element: StygianLbPage },
  { path: "/stygian", Element: StygianClearsPage },
  { path: "/stygian/u/:uid", Element: ProfilePage, props: { profileType: "stygian" } },
  { path: "/leaderboards/:calculationId", Element: LeaderboardsPage },
  { path: "/leaderboards/:calculationId/:variant", Element: LeaderboardsPage },
  { path: "/settings", Element: SettingsPage },
  { path: "/privacy-policy", Element: PrivacyPolicyPage },
  {
    path: "*",
    Element: PageMessage,
    props: { message: "404. Page not found." },
  },
];

const App = () => {
  useEffect(() => {
    domainRedirect();
    clearFiltersFromLS();

    // const _body = document.querySelector("body");
    // _body?.style.setProperty("--pixel-density", "" + window.devicePixelRatio);
    // const isRetina = window.devicePixelRatio > 1;
    // const isNarrow = window.innerWidth <= 1450;
  }, []);

  if (MAINTENANCE_MODE) {
    return (
      <SettingsContextProvider>
        <LastProfilesContextProvider>
          <BrowserRouter basename={BASENAME}>
            <div id="top-of-the-page">
              {/* <NotificationBar /> */}
              <Navbar />
            </div>
            <NavbarTabs />

            <ContentWrapper>
              <HoverElementContextProvider>
                <Routes>
                  <Route
                    path="*"
                    element={
                      <PageMessage message="Akasha is under maintenance right now.\nThis might take few hours." />
                    }
                  />
                </Routes>
              </HoverElementContextProvider>
            </ContentWrapper>

            <Footer />
          </BrowserRouter>
        </LastProfilesContextProvider>
      </SettingsContextProvider>
    );
  }

  return (
    // <QueryClientProvider client={queryClient}>
    <SettingsContextProvider>
      <SessionDataContextProvider>
        <LastProfilesContextProvider>
          <BrowserRouter basename={BASENAME}>
            {/* <NotificationsContextProvider> */}
            <AdProviderContextProvider>
              <TitleContextProvider>
                <TranslationContextProvider>
                  <div id="top-of-the-page">
                    {/* <NotificationBar /> */}
                    <Navbar />
                  </div>
                  <NavbarTabs />

                  <div className="flex-special-container mt-10">
                    <AdsComponentManager
                      adType="LeaderboardATF"
                      dataAdSlot="6204085735"
                      hybrid="desktop"
                    />
                  </div>

                  <ContentWrapper>
                    <HoverElementContextProvider>
                      <Giveaway />

                      <PageErrorBoundary>
                        <Suspense
                          fallback={
                            <div className="page-loading">
                              <Spinner />
                            </div>
                          }
                        >
                          <Routes>
                            {appRoutes.map((route) => {
                              const { Element, path } = route;

                              return (
                                <Route
                                  key={path}
                                  path={path}
                                  element={<Element {...route?.props} />}
                                />
                              );
                            })}
                          </Routes>
                        </Suspense>
                      </PageErrorBoundary>
                    </HoverElementContextProvider>

                    <div className="flex-special-container">
                      <AdsComponentManager
                        adType="LeaderboardBTF"
                        dataAdSlot="6204085735"
                        hybrid="mobile"
                      />
                      <AdsComponentManager adType="RichMedia" />
                    </div>
                  </ContentWrapper>

                  <Footer />
                </TranslationContextProvider>
              </TitleContextProvider>
            </AdProviderContextProvider>
            {/* </NotificationsContextProvider> */}
          </BrowserRouter>
        </LastProfilesContextProvider>
      </SessionDataContextProvider>
    </SettingsContextProvider>
    // </QueryClientProvider>
  );
};

export default App;
