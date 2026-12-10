import "../style.scss";
import "../../StygianHistoryPage/style.scss";

import {
  GenshinUserCard,
  LastUpdated,
  Spinner,
  StylizedContentBlock,
  stygianProgressToColor,
} from "../../../components";
import {
  BossTierView,
  HeatmapView,
  PairsView,
  RematchView,
  TierView,
} from "../../StygianHistoryPage/StatsViews";
import {
  OpenedCharacter,
  StygianBossesData,
  StygianPlayerData,
  StygianRun,
} from "../../StygianHistoryPage/types";
import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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
} from "../../../utils/helpers";
import { faShareNodes, faUpload } from "@fortawesome/free-solid-svg-icons";
import { useParams, useSearchParams } from "react-router-dom";

import { CharacterBuildModal } from "../../StygianHistoryPage/CharacterBuildModal";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { ResponseData } from "../ProfilePage";
import { RunsView } from "../../StygianHistoryPage/RunsView";
import { SessionDataContext } from "../../../context/SessionData/SessionDataContext";
import { StygianRanksProvider } from "../../StygianHistoryPage/stygianRanks";
import { TitleContext } from "../../../context/TitleProvider/TitleProviderContext";
import { TranslationContext } from "../../../context/TranslationProvider/TranslationProviderContext";
import axios from "axios";
import { fetchStygianBosses } from "../../StygianHistoryPage/stygianHistoryUtils";

type Tab = "solo" | "coop" | "tier" | "bosses" | "rematch" | "heat" | "pairs";

const TABS: { tab: Tab; label: string }[] = [
  { tab: "solo", label: "Solo" },
  { tab: "coop", label: "Co-Op" },
  { tab: "tier", label: "Tier List" },
  { tab: "bosses", label: "Boss Tiers" },
  { tab: "rematch", label: "Rematches" },
  { tab: "heat", label: "Heatmap" },
  { tab: "pairs", label: "Pairs" },
];

const isTab = (value: string | null): value is Tab =>
  TABS.some(({ tab }) => tab === value);

// share modal: blob undefined while the image renders
type ShareState = { blob?: Blob; error?: string; fileName: string };

type UploadStatus = {
  type: "pending" | "success" | "error";
  message: string;
};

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
  const [uploadStatus, setUploadStatus] = useState<UploadStatus>();
  // undefined = still fetching, null = no namecard
  const [namecardURL, setNamecardURL] = useState<string | null>();
  const [nickname, setNickname] = useState<string>();
  // undefined = still fetching, null = no Akasha profile for this UID
  const [account, setAccount] = useState<any | null>();
  // ms timestamp of the newest Irminsul upload of this UID
  const [lastUploadedAt, setLastUploadedAt] = useState<number>();

  const [share, setShare] = useState<ShareState>();

  const uploadInput = useRef<HTMLInputElement>(null);
  const shareTarget = useRef<HTMLDivElement>(null);

  const { uid } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const requestedTab: Tab = isTab(tabParam) ? tabParam : "solo";

  // ?season=<scheduleId> of the selected run; absent = the newest one
  const seasonParam = searchParams.get("season");

  // tab and season in one update: two separate setSearchParams calls in the
  // same tick would overwrite each other
  const updateView = useCallback(
    (next: { tab?: Tab; season?: number | null }) => {
      setSearchParams(
        (prev) => {
          const params = new URLSearchParams(prev);
          if (next.tab !== undefined) {
            if (next.tab === "solo") params.delete("tab");
            else params.set("tab", next.tab);
          }
          if (next.season !== undefined) {
            if (next.season === null) params.delete("season");
            else params.set("season", String(next.season));
          }
          return params;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );
  const { setTitle } = useContext(TitleContext);
  const { translate } = useContext(TranslationContext);
  const { isBound } = useContext(SessionDataContext);

  const isOwner = isBound(uid);

  const fetchPlayerData = useCallback(async () => {
    if (!uid) return;
    setIsLoading(true);
    setError(undefined);

    try {
      const url = `/api/stygianHistory/player/${encodeURIComponent(uid)}`;
      const response = await axios.get(url);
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
    setUploadStatus(undefined);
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
        setNickname(account?.playerInfo?.nickname || undefined);
        const nameCardLink: string | undefined = account?.nameCardLink;
        const namecardIcon = nameCardLink
          ?.split("/")
          .slice(-1)[0]
          .split(".")[0];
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
  useEffect(() => {
    if (!uid) return;
    setIsFetchingProfiles(true);
    setLastUploadedAt(undefined);
    const controller = new AbortController();
    axios
      .get(`/api/getRelevantProfiles/${encodeURIComponent(uid)}`, {
        signal: controller.signal,
        headers: { Authorization: `Bearer ${getSessionIdFromCookie()}` },
      })
      .then((response) => {
        const profiles = response.data?.data || [];
        setRelevantProfiles(profiles);
        // the Stygian entry carries the time of the newest upload
        setLastUploadedAt(
          profiles.find((p: any) => p.isStygian && p.uid === uid)
            ?.stygianLastUploadedAt,
        );
        setIsFetchingProfiles(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setIsFetchingProfiles(false);
      });
    return () => controller.abort();
  }, [uid]);

  useEffect(() => {
    fetchStygianBosses().then(setBosses);
  }, []);

  useEffect(() => {
    setTimeout(() => {
      setTitle(
        `${nickname || "?"} - ${translate("Stygian Onslaught")} | Akasha System`,
      );
    }, 0);
  }, [nickname, translate]);

  const soloRuns = playerData?.solo || [];
  const coopRuns = playerData?.coop || [];
  const hasRecords = soloRuns.length + coopRuns.length > 0;
  const visibleTabs = TABS.filter(
    ({ tab }) => tab !== "coop" || coopRuns.length > 0,
  );
  // ?tab=coop on an account without co-op runs falls back to solo
  const tab: Tab =
    requestedTab === "coop" && playerData && !coopRuns.length
      ? "solo"
      : requestedTab;

  const listedRuns = tab === "coop" ? coopRuns : soloRuns;
  const selectedIndex = Math.max(
    0,
    listedRuns.findIndex((run) => String(run.scheduleId) === seasonParam),
  );

  const selectTab = (next: Tab) => updateView({ tab: next, season: null });

  const selectRun = (index: number) =>
    updateView({
      season: index > 0 ? (listedRuns[index]?.scheduleId ?? null) : null,
    });

  const goToRun = useCallback(
    (run: StygianRun) => {
      const index = soloRuns.indexOf(run);
      updateView({ tab: "solo", season: index > 0 ? run.scheduleId : null });
      window.scrollTo(0, 0);
    },
    [soloRuns, updateView],
  );

  const handleUpload = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file || !uid) return;

    setUploadStatus({ type: "pending", message: "Uploading..." });

    const formData = new FormData();
    formData.append("file", file);

    try {
      const url = `/api/stygianHistory/upload/${encodeURIComponent(uid)}`;
      const response = await axios.post(url, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
          Authorization: `Bearer ${getSessionIdFromCookie()}`,
        },
      });

      const { data, error } = response.data;
      if (error) {
        setUploadStatus({ type: "error", message: error });
      } else {
        const {
          insert = 0,
          replace = 0,
          merge = 0,
          keep = 0,
        } = data?.runs || {};
        const counts = [
          `${insert} new`,
          `${replace} replaced`,
          `${merge} merged`,
          `${keep} unchanged`,
        ].join(", ");
        setUploadStatus({
          type: "success",
          message: `${data?.isNewUpload ? "Uploaded" : "Already uploaded before"}: ${counts} runs${
            data?.verified ? "" : " (unsigned export)"
          }. Refresh the page (todo: refresh it automatically for the user DUH).`,
        });
        // a re-upload of the same export keeps its original uploadedAt
        if (data?.isNewUpload) setLastUploadedAt(Date.now());
        setTimeout(fetchPlayerData, 2 * 60 * 1000 + 5000);
      }
    } catch (err: any) {
      const tooLarge = err?.response?.status === 400;
      setUploadStatus({
        type: "error",
        message: tooLarge
          ? "The file is too large (max 10 MB)."
          : "Upload failed.",
      });
    }

    if (uploadInput.current) uploadInput.current.value = "";
  };

  const isUploading = uploadStatus?.type === "pending";

  const handleShare = async (event: React.MouseEvent<HTMLElement>) => {
    const node = shareTarget.current;
    if (!node) return;
    const fileName = `stygian-${uid}-${tab}.png`;
    // backlight (and border) in the difficulty color of the shown run; the
    // stats tabs show no single run, so that of the newest one
    const isRunTab = tab === "solo" || tab === "coop";
    const run = isRunTab
      ? listedRuns[selectedIndex]
      : soloRuns[0] || coopRuns[0];
    const difficultyColor = run
      ? stygianProgressToColor(run.difficulty)
      : undefined;
    setShare({ fileName });
    applyModalBodyStyle(getRelativeCoords(event));
    try {
      const blob = await renderStygianShareImage(node, {
        namecardURL,
        difficultyColor,
      });
      // a closed modal (undefined) or one for another render stays as it is
      setShare((prev) =>
        prev?.fileName === fileName && !prev.blob ? { blob, fileName } : prev,
      );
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

  // same floating icon buttons as the top right of /profile/:uid
  // (last upload and share for everyone, the upload button for the owner only)
  const floatingButtons = (
    <div className="floating-profile-buttons-wrapper">
      <div className="floating-profile-buttons">
        <LastUpdated label="last update" lastProfileUpdate={lastUploadedAt} />
        {isOwner && (
          <label
            title="Upload Irminsul export"
            className={cssJoin([
              "floating-button",
              isUploading ? "disable-btn" : "",
            ])}
          >
            <FontAwesomeIcon icon={faUpload} size="1x" />
            <input
              ref={uploadInput}
              type="file"
              accept=".json,application/json"
              hidden
              disabled={isUploading}
              onChange={(event) => handleUpload(event.target.files)}
            />
          </label>
        )}
        {hasRecords && (
          <div
            title="Share this tab as an image"
            className={cssJoin([
              "floating-button",
              isRenderingShare ? "disable-btn" : "",
            ])}
            onClick={handleShare}
          >
            <FontAwesomeIcon icon={faShareNodes} size="1x" />
          </div>
        )}
      </div>
    </div>
  );

  const uploadStatusMessage = uploadStatus && (
    <div className="sh-upload">
      <span className={`sh-upload-status ${uploadStatus.type}`}>
        {uploadStatus.message}
      </span>
    </div>
  );

  const statsProps = {
    runs: soloRuns,
    bosses,
    releaseVersions: playerData?.releaseVersions,
    onGoToRun: goToRun,
  };
  const soloBattles = useMemo(
    () => soloRuns.flatMap((run) => run.battles),
    [soloRuns],
  );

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
          <p className="sh-empty">
            No Stygian Onslaught records uploaded for this UID.
          </p>
          {isOwner && (
            <>
              <p className="sh-empty">
                Export your history with Irminsul and upload the .json file with
                the upload button in the top right.
              </p>
            </>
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
      default:
        return (
          // ranks of every solo run in one request, so switching runs needs none
          <StygianRanksProvider uid={uid} battles={soloBattles}>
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
                    <GenshinUserCard accountData={{ account }} />
                  </div>
                </div>
              )}
              {uploadStatusMessage}
              <header className="sh-header">
                {hasRecords && (
                  <div className="sh-tabs">
                    {visibleTabs.map(({ tab: t, label }) => (
                      <button
                        key={t}
                        className={cssJoin([t === tab ? "active" : ""])}
                        onClick={() => selectTab(t)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </header>
              <div ref={shareTarget}>
                <StygianShareHeader
                  uid={uid}
                  account={account}
                  namecardURL={namecardURL}
                />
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
