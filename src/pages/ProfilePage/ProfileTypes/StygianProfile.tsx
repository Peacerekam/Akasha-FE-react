import "../style.scss";
import "../../StygianHistoryPage/style.scss";

import {
  BossTierView,
  HeatmapView,
  PairsView,
  RematchView,
  TierView,
} from "../../StygianHistoryPage/StatsViews";
import {
  GenshinUserCard,
  LastUpdated,
  Spinner,
  StylizedContentBlock,
  stygianProgressToColor,
} from "../../../components";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import {
  OpenedCharacter,
  StygianBossesData,
  StygianPlayerData,
  StygianRun,
} from "../../StygianHistoryPage/types";
import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  StygianShareHeader,
  StygianShareModal,
  renderStygianShareImage,
} from "../../StygianHistoryPage/StygianShare";
import {
  applyModalBodyStyle,
  cssJoin,
  getRelativeCoords,
  getSessionIdFromCookie,
  optsHeadersSessionID,
} from "../../../utils/helpers";
import {
  faEye,
  faEyeSlash,
  faPuzzlePiece,
  faRankingStar,
  faRepeat,
  faScaleBalanced,
  faShareNodes,
  faSkull,
  faTableCells,
  faUpload,
  faUser,
  faUsers,
} from "@fortawesome/free-solid-svg-icons";

import { CharacterBuildModal } from "../../StygianHistoryPage/CharacterBuildModal";
import { CompareView } from "../../StygianHistoryPage/CompareView";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { LastProfilesContext } from "../../../context/LastProfiles/LastProfilesContext";
import { ResponseData } from "../ProfilePage";
import { RunsView } from "../../StygianHistoryPage/RunsView";
import { SessionDataContext } from "../../../context/SessionData/SessionDataContext";
import { StygianRanksProvider } from "../../StygianHistoryPage/stygianRanks";
import { StygianUploadModal } from "../../StygianHistoryPage/StygianUploadModal";
import { TitleContext } from "../../../context/TitleProvider/TitleProviderContext";
import { TranslationContext } from "../../../context/TranslationProvider/TranslationProviderContext";
import axios from "axios";
import { fetchStygianBosses } from "../../StygianHistoryPage/stygianHistoryUtils";
import { getStygianMedal } from "../../../utils/stygianMedal";
import { isSameProfileTab } from "../../../utils/profileTabs";
import { useCanSeeStygian } from "../../../context/SessionData/useCanSeeStygian";
import { useStygianUpload } from "../../StygianHistoryPage/useStygianUpload";

type Tab = "solo" | "coop" | "tier" | "bosses" | "rematch" | "heat" | "pairs" | "compare";

const TABS: { tab: Tab; label: string; icon: IconDefinition }[] = [
  { tab: "solo", label: "Solo", icon: faUser },
  { tab: "coop", label: "Co-Op", icon: faUsers },
  { tab: "tier", label: "Tier List", icon: faRankingStar },
  { tab: "bosses", label: "Boss Tiers", icon: faSkull },
  { tab: "rematch", label: "Rematches", icon: faRepeat },
  { tab: "heat", label: "Heatmap", icon: faTableCells },
  { tab: "pairs", label: "Pairs", icon: faPuzzlePiece },
  { tab: "compare", label: "Compare", icon: faScaleBalanced },
];

const isTab = (value: string | null): value is Tab => TABS.some(({ tab }) => tab === value);

type View = { tab?: Tab; season?: number | null };

// the URL's parameters with another tab and/or season
const withView = (search: URLSearchParams, next: View) => {
  const params = new URLSearchParams(search);
  if (next.tab !== undefined) {
    if (next.tab === "solo") params.delete("tab");
    else params.set("tab", next.tab);
  }
  if (next.season !== undefined) {
    if (next.season === null) params.delete("season");
    else params.set("season", String(next.season));
  }
  return params;
};

// the backend keeps the ranks of a player's battles for 2 minutes, so after an
// upload they can be of the runs before it for that long
const RANKS_CACHE_TIME = 2 * 60 * 1000 + 5000;

// share modal: blob undefined while the image renders
type ShareState = { blob?: Blob; error?: string; fileName: string };

type StygianProfileProps = {
  setRelevantProfiles: React.Dispatch<React.SetStateAction<any[]>>;
  setIsFetchingProfiles: React.Dispatch<React.SetStateAction<boolean>>;
  setResponseData: React.Dispatch<React.SetStateAction<ResponseData>>;
};

export const StygianProfile: React.FC<StygianProfileProps> = ({
  setRelevantProfiles,
  setIsFetchingProfiles,
  setResponseData,
}) => {
  const [playerData, setPlayerData] = useState<StygianPlayerData>();
  const [bosses, setBosses] = useState<StygianBossesData>();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [openedCharacter, setOpenedCharacter] = useState<OpenedCharacter>();
  // undefined = still fetching, null = no namecard
  const [namecardURL, setNamecardURL] = useState<string | null>();
  const [nickname, setNickname] = useState<string>();
  // undefined = still fetching, null = no Akasha profile for this UID
  const [account, setAccount] = useState<any | null>();
  // ms timestamp of the newest Irminsul upload of this UID
  const [lastUploadedAt, setLastUploadedAt] = useState<number>();

  const [share, setShare] = useState<ShareState>();
  const [isTogglingVisibility, setIsTogglingVisibility] = useState(false);

  const shareTarget = useRef<HTMLDivElement>(null);

  const { uid } = useParams();

  // the shown UID, for requests that finish after switching to another profile
  const shownUid = useRef<string>();
  const ranksTimer = useRef<number>();
  useEffect(() => {
    shownUid.current = uid;
    return () => {
      shownUid.current = undefined;
      window.clearTimeout(ranksTimer.current);
    };
  }, [uid]);

  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const tabParam = searchParams.get("tab");
  const requestedTab: Tab = isTab(tabParam) ? tabParam : "solo";

  // ?season=<scheduleId> of the selected run; absent = the newest one
  const seasonParam = searchParams.get("season");

  // tab and season in one update: two separate setSearchParams calls in the
  // same tick would overwrite each other. Each update is a new history entry,
  // so the browser's back button returns to the previous tab/season
  const updateView = useCallback(
    (next: View) => {
      setSearchParams((prev) => withView(prev, next));
    },
    [setSearchParams],
  );

  const { addTab, setStygianMedal, lastProfiles } = useContext(LastProfilesContext);
  const { setTitle } = useContext(TitleContext);
  const { translate } = useContext(TranslationContext);
  const { isBound, profileObject } = useContext(SessionDataContext);

  const canSeeStygian = useCanSeeStygian();

  const isOwner = isBound(uid);

  const fetchPlayerData = useCallback(async () => {
    if (!uid) return;
    setIsLoading(true);
    setError(undefined);

    try {
      const url = `/api/stygianHistory/player/${encodeURIComponent(uid)}`;
      const response = await axios.get(url, optsHeadersSessionID());
      const { data, error } = response.data;
      if (error) setError(error);
      setPlayerData(data);
    } catch (err) {
      setError("Could not load the records, try again later.");
    }

    setIsLoading(false);
  }, [uid]);

  useEffect(() => {
    setPlayerData(undefined);
    fetchPlayerData();
  }, [fetchPlayerData]);

  // same background as the profile page: upscaled namecard of the account
  useEffect(() => {
    if (!uid) return;
    setNamecardURL(undefined);
    setNickname(undefined);
    setAccount(undefined);
    const controller = new AbortController();
    axios
      .get(`/api/user/${encodeURIComponent(uid)}`, {
        signal: controller.signal,
        headers: { Authorization: `Bearer ${getSessionIdFromCookie()}` },
      })
      .then((response) => {
        const account = response.data?.data?.account;
        // only the account: an error here (no Akasha profile) shouldn't
        // replace the records with ProfilePage's error screen
        setResponseData({ account: account || null });
        setAccount(account || null);
        const nickname = account?.playerInfo?.nickname;
        setNickname(nickname || undefined);
        const nameCardLink: string | undefined = account?.nameCardLink;
        const namecardIcon = nameCardLink?.split("/").slice(-1)[0].split(".")[0];
        setNamecardURL(
          namecardIcon
            ? `${axios.defaults.baseURL}/public/genshin_namecards/1280/${namecardIcon}.jpg`
            : null,
        );
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setNamecardURL(null);
        setAccount(null);
      });
    return () => controller.abort();
  }, [uid]);

  // profile selector above the page, same as on /profile/:uid
  const fetchProfiles = useCallback(
    async (signal?: AbortSignal) => {
      if (!uid) return;
      const response = await axios.get(`/api/getRelevantProfiles/${encodeURIComponent(uid)}`, {
        signal,
        headers: { Authorization: `Bearer ${getSessionIdFromCookie()}` },
      });
      if (shownUid.current !== uid) return;
      const profiles = response.data?.data || [];
      setRelevantProfiles(profiles);
      // the Stygian entry carries the time of the newest upload
      setLastUploadedAt(
        profiles.find((p: any) => p.isStygian && p.uid === uid)?.stygianLastUploadedAt,
      );
    },
    [uid],
  );

  useEffect(() => {
    if (!uid) return;
    setIsFetchingProfiles(true);
    setLastUploadedAt(undefined);
    const controller = new AbortController();
    fetchProfiles(controller.signal)
      .catch(() => {})
      .then(() => {
        if (!controller.signal.aborted) setIsFetchingProfiles(false);
      });
    return () => controller.abort();
  }, [fetchProfiles]);

  useEffect(() => {
    fetchStygianBosses().then(setBosses);
  }, []);

  useEffect(() => {
    setTimeout(() => {
      setTitle(`${nickname || "?"} - ${translate("Stygian Onslaught")} | Akasha System`);
    }, 0);
  }, [nickname, translate]);

  const soloRuns = playerData?.solo || [];
  const coopRuns = playerData?.coop || [];
  const hasRecords = soloRuns.length + coopRuns.length > 0;

  // not in the request above: the session can load after the account
  useEffect(() => {
    if (!uid || !canSeeStygian) return;
    if (String(account?.uid) !== uid) return; // still the previous profile's
    const nickname = account.playerInfo?.nickname;
    if (nickname) addTab(uid, nickname, account, true);
  }, [uid, account, canSeeStygian]);

  // records without an Akasha profile: the tab is named by the UID. An existing
  // tab is left alone, the account may be missing only because its request failed
  useEffect(() => {
    if (!uid || !canSeeStygian || account !== null || !hasRecords) return;
    if (String(playerData?.uid) !== uid) return; // still the previous profile's
    if (lastProfiles.some((a) => isSameProfileTab(a, { uid, isStygian: true }))) return;
    addTab(uid, uid, undefined, true);
  }, [uid, account, playerData, canSeeStygian]);

  // medal on the navbar tab: the highest one of the solo runs, as in the profile
  // selector. Without runs, the one from the in-game profile
  const stygianTab = lastProfiles.find((a) =>
    isSameProfileTab(a, { uid: uid || "", isStygian: true }),
  );
  const hasTab = !!stygianTab;
  const tabMedal = stygianTab?.stygianMedal;
  useEffect(() => {
    if (!uid || !hasTab) return;
    let medal = 0;
    // right after switching profiles both can still be of the previous one
    if (String(playerData?.uid) === uid && soloRuns.length) {
      medal = Math.max(...soloRuns.map((run) => getStygianMedal(run.difficulty, run.totalTime)));
    } else if (String(account?.uid) === uid) {
      const { stygianIndex, stygianSeconds } = account.playerInfo || {};
      const current = getStygianMedal(+stygianIndex || 0, +stygianSeconds || undefined);
      medal = Math.max(tabMedal || 0, current);
    }
    if (medal && medal !== tabMedal) setStygianMedal(uid, medal);
  }, [uid, hasTab, tabMedal, account, playerData]);

  const visibleTabs = TABS.filter(({ tab }) => tab !== "coop" || coopRuns.length > 0);
  // ?tab=coop on an account without co-op runs falls back to solo
  const tab: Tab =
    requestedTab === "coop" && playerData && !coopRuns.length ? "solo" : requestedTab;

  const listedRuns = tab === "coop" ? coopRuns : soloRuns;
  const selectedIndex = Math.max(
    0,
    listedRuns.findIndex((run) => String(run.scheduleId) === seasonParam),
  );

  // the newest season of a tab. A link that wouldn't change the view keeps the
  // URL as it is, so clicking it adds no history entry
  const getTabSearch = (next: Tab) => {
    if (next === tab && selectedIndex === 0) return location.search;
    return withView(searchParams, { tab: next, season: null }).toString();
  };

  const selectRun = (index: number) => {
    if (index === selectedIndex) return;
    updateView({
      season: index > 0 ? (listedRuns[index]?.scheduleId ?? null) : null,
    });
  };

  const goToRun = useCallback(
    (run: StygianRun) => {
      const index = soloRuns.indexOf(run);
      updateView({ tab: "solo", season: index > 0 ? run.scheduleId : null });
      window.scrollTo(0, 0);
    },
    [soloRuns, updateView],
  );

  // the runs again, the shown ones stay until the new ones are here
  const refreshPlayerData = async () => {
    if (!uid) return;
    const url = `/api/stygianHistory/player/${encodeURIComponent(uid)}`;
    const { data, error } = (await axios.get(url, optsHeadersSessionID())).data;
    if (error || !data) throw new Error(error || "No data");
    if (shownUid.current !== uid) return;
    setError(undefined);
    setPlayerData(data);
  };

  // the backend answers an upload once the runs are processed and saved
  const refreshAfterUpload = async () => {
    fetchProfiles().catch(() => {}); // run count and last upload time
    await refreshPlayerData();
    if (shownUid.current !== uid) return;
    window.clearTimeout(ranksTimer.current);
    ranksTimer.current = window.setTimeout(
      () => refreshPlayerData().catch(() => {}),
      RANKS_CACHE_TIME,
    );
  };

  const { uploadStatus, isUploadOpen, openUploadModal, closeUploadModal, handleUpload } =
    useStygianUpload(uid, refreshAfterUpload);

  // back/forward can change the view under an open modal
  useEffect(() => {
    setOpenedCharacter(undefined);
    setShare(undefined);
    closeUploadModal();
  }, [uid, tabParam, seasonParam]);

  const toggleVisibility = async () => {
    if (!uid) return;
    setIsTogglingVisibility(true);
    try {
      const url = `/api/stygianHistory/toggleVisibility/${encodeURIComponent(uid)}`;
      const { data } = (await axios.post(url, null, optsHeadersSessionID())).data;
      if (data && shownUid.current === uid) {
        setPlayerData((prev) => prev && { ...prev, isHidden: data.isHidden });
        // the label on the profile selector's tile
        setRelevantProfiles((prev) =>
          prev.map((p) => (p.isStygian ? { ...p, isStygianHidden: data.isHidden } : p)),
        );
      }
    } catch (err) {
      console.log(err); // the icon keeps showing the old state
    }
    setIsTogglingVisibility(false);
  };

  const handleShare = async (event: React.MouseEvent<HTMLElement>) => {
    const node = shareTarget.current;
    if (!node) return;
    const fileName = `stygian-${uid}-${tab}.png`;
    // backlight (and border) in the difficulty color of the shown run; the
    // stats tabs show no single run, so that of the newest one
    const isRunTab = tab === "solo" || tab === "coop";
    const run = isRunTab ? listedRuns[selectedIndex] : soloRuns[0] || coopRuns[0];
    const difficultyColor = run ? stygianProgressToColor(run.difficulty) : undefined;
    setShare({ fileName });
    applyModalBodyStyle(getRelativeCoords(event));
    try {
      const blob = await renderStygianShareImage(node, {
        namecardURL,
        difficultyColor,
      });
      // a closed modal (undefined) or one for another render stays as it is
      setShare((prev) => (prev?.fileName === fileName && !prev.blob ? { blob, fileName } : prev));
    } catch (err) {
      console.log(err);
      setShare((prev) =>
        prev?.fileName === fileName && !prev.blob
          ? {
              error: "Could not generate the image, try again later.",
              fileName,
            }
          : prev,
      );
    }
  };

  const isRenderingShare = !!share && !share.blob && !share.error;

  const isHidden = !!playerData?.isHidden;
  const visibilityLabel = isHidden
    ? "Hidden: only you can see this page. Click to make it public"
    : "Public: click to hide your Stygian history from others";

  // same floating icon buttons as the top right of /profile/:uid
  // (last upload and share for everyone, upload and visibility for the owner only)
  const floatingButtons = (
    <div className="floating-profile-buttons-wrapper">
      <div className="floating-profile-buttons">
        <LastUpdated label="last update" lastProfileUpdate={lastUploadedAt} />
        {isOwner && (
          <button
            type="button"
            title="Upload Irminsul export"
            aria-label="Upload Irminsul export"
            className="floating-button"
            onClick={openUploadModal}
          >
            <FontAwesomeIcon icon={faUpload} size="1x" />
          </button>
        )}
        {isOwner && playerData && (
          <button
            type="button"
            title={visibilityLabel}
            aria-label={visibilityLabel}
            className={cssJoin([
              "floating-button",
              isTogglingVisibility || profileObject.disableDbUpdates ? "disable-btn" : "",
            ])}
            disabled={isTogglingVisibility || !!profileObject.disableDbUpdates}
            onClick={toggleVisibility}
          >
            <FontAwesomeIcon icon={isHidden ? faEyeSlash : faEye} size="1x" fixedWidth />
          </button>
        )}
        {hasRecords && (
          <button
            type="button"
            title="Share this tab as an image"
            aria-label="Share this tab as an image"
            className={cssJoin(["floating-button", isRenderingShare ? "disable-btn" : ""])}
            onClick={handleShare}
          >
            <FontAwesomeIcon icon={faShareNodes} size="1x" />
          </button>
        )}
      </div>
    </div>
  );

  // the modal shows it while open
  // const uploadStatusMessage = uploadStatus && !isUploadOpen && (
  //   <div className="sh-upload">
  //     <span className={`sh-upload-status ${uploadStatus.type}`}>{uploadStatus.message}</span>
  //   </div>
  // );

  const statsProps = {
    runs: soloRuns,
    bosses,
    releaseVersions: playerData?.releaseVersions,
    obtainedDates: playerData?.obtainedDates,
    onGoToRun: goToRun,
  };
  const soloBattles = useMemo(() => soloRuns.flatMap((run) => run.battles), [soloRuns]);

  const content = (() => {
    if (isLoading && !playerData) {
      return (
        <div className="sh-loading">
          <Spinner />
        </div>
      );
    }

    if (error) return <p className="sh-empty">{error}</p>;

    if (!hasRecords) {
      return (
        <>
          <p className="sh-empty">No Stygian Onslaught records uploaded for this UID.</p>
          {isOwner && (
            <p className="sh-empty">
              Use the upload button in the top right to see how to export and upload your history.
            </p>
          )}
        </>
      );
    }

    switch (tab) {
      case "tier":
        return <TierView {...statsProps} />;
      case "bosses":
        return <BossTierView {...statsProps} />;
      case "rematch":
        return <RematchView {...statsProps} />;
      case "heat":
        return <HeatmapView {...statsProps} />;
      case "pairs":
        return <PairsView {...statsProps} />;
      case "compare":
        return (
          <CompareView
            uid={uid}
            runs={soloRuns}
            bosses={bosses}
            refreshKey={playerData}
            onGoToRun={goToRun}
          />
        );
      default:
        return (
          // ranks of every solo run in one request, so switching runs needs none
          <StygianRanksProvider uid={uid} battles={soloBattles} refreshKey={playerData}>
            <RunsView
              runs={listedRuns}
              mode={tab === "coop" ? "coop" : "solo"}
              bosses={bosses}
              playerName={nickname}
              selectedIndex={selectedIndex}
              onSelect={selectRun}
              onOpenCharacter={setOpenedCharacter}
            />
          </StygianRanksProvider>
        );
    }
  })();

  const contentBlockClassNames = cssJoin([
    "content-block w-100 stygian-history-page",
    account?.patreon?.active ? "patreon-profile" : "",
  ]);

  return (
    <div>
      {floatingButtons}
      <div className="flex">
        <div id="content-container" className="w-100">
          <div className={contentBlockClassNames}>
            <StylizedContentBlock
              variant="gradient"
              revealCondition={!isLoading && namecardURL !== undefined}
              overrideImage={namecardURL || undefined}
            />
            <div className="relative sh-inner">
              {account !== null && (
                <div className="flex profile-header-wrapper">
                  <div className="flex gap-10 profile-header">
                    <GenshinUserCard accountData={{ account }} isStygian />
                  </div>
                </div>
              )}
              {/* {uploadStatusMessage} */}
              <header className="sh-header">
                {hasRecords && (
                  <nav className="sh-tabs">
                    {visibleTabs.map(({ tab: t, label, icon }) => (
                      <Link
                        key={t}
                        className={cssJoin([t === tab ? "active" : ""])}
                        aria-current={t === tab ? "page" : undefined}
                        to={{ search: getTabSearch(t) }}
                      >
                        <FontAwesomeIcon icon={icon} />
                        {label}
                      </Link>
                    ))}
                  </nav>
                )}
              </header>
              <div ref={shareTarget}>
                <StygianShareHeader uid={uid} account={account} namecardURL={namecardURL} />
                {content}
              </div>
            </div>
          </div>
        </div>

        {openedCharacter && (
          <CharacterBuildModal
            character={openedCharacter.character}
            battleId={openedCharacter.battleId}
            uid={uid}
            onClose={() => setOpenedCharacter(undefined)}
          />
        )}

        {isUploadOpen && (
          <StygianUploadModal
            status={uploadStatus}
            onUpload={handleUpload}
            onClose={closeUploadModal}
          />
        )}

        {share && (
          <StygianShareModal
            blob={share.blob}
            error={share.error}
            fileName={share.fileName}
            onClose={() => setShare(undefined)}
          />
        )}
      </div>
    </div>
  );
};
