import "./style.scss";

import { HeatmapView, PairsView, RematchView, TierView } from "./StatsViews";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { OpenedCharacter, StygianBossesData, StygianPlayerData, StygianRun } from "./types";
import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Spinner, StylizedContentBlock } from "../../components";
import { cssJoin, getSessionIdFromCookie } from "../../utils/helpers";

import { CharacterBuildModal } from "./CharacterBuildModal";
import { RunsView } from "./RunsView";
import { SessionDataContext } from "../../context/SessionData/SessionDataContext";
import { StygianRanksProvider } from "./stygianRanks";
import { TitleContext } from "../../context/TitleProvider/TitleProviderContext";
import { TranslationContext } from "../../context/TranslationProvider/TranslationProviderContext";
import axios from "axios";
import { fetchStygianBosses } from "./stygianHistoryUtils";

type Tab = "solo" | "coop" | "tier" | "rematch" | "heat" | "pairs";

const TABS: { tab: Tab; label: string }[] = [
  { tab: "solo", label: "Solo" },
  { tab: "coop", label: "Co-Op" },
  { tab: "tier", label: "Tier List" },
  { tab: "rematch", label: "Rematches" },
  { tab: "heat", label: "Heatmap" },
  { tab: "pairs", label: "Pairs" },
];

const isTab = (value: string | null): value is Tab => TABS.some(({ tab }) => tab === value);

type UploadStatus = {
  type: "pending" | "success" | "error";
  message: string;
};

export const StygianHistoryPage: React.FC = () => {
  const [playerData, setPlayerData] = useState<StygianPlayerData>();
  const [bosses, setBosses] = useState<StygianBossesData>();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [openedCharacter, setOpenedCharacter] = useState<OpenedCharacter>();
  const [uploadStatus, setUploadStatus] = useState<UploadStatus>();
  // undefined = still fetching, null = no namecard
  const [namecardURL, setNamecardURL] = useState<string | null>();
  const [nickname, setNickname] = useState<string>();

  const uploadInput = useRef<HTMLInputElement>(null);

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
        { replace: true }
      );
    },
    [setSearchParams]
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
    const controller = new AbortController();
    axios
      .get(`/api/user/${encodeURIComponent(uid)}`, {
        signal: controller.signal,
        headers: { Authorization: `Bearer ${getSessionIdFromCookie()}` },
      })
      .then((response) => {
        const account = response.data?.data?.account;
        setNickname(account?.playerInfo?.nickname || undefined);
        const nameCardLink: string | undefined = account?.nameCardLink;
        const namecardIcon = nameCardLink?.split("/").slice(-1)[0].split(".")[0];
        setNamecardURL(
          namecardIcon
            ? `${axios.defaults.baseURL}/public/genshin_namecards/1280/${namecardIcon}.jpg`
            : null
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) setNamecardURL(null);
      });
    return () => controller.abort();
  }, [uid]);

  useEffect(() => {
    fetchStygianBosses().then(setBosses);
  }, []);

  useEffect(() => {
    setTimeout(() => {
      setTitle(`${uid} - ${translate("Stygian Onslaught")} | Akasha System`);
    }, 0);
  }, [uid, translate]);

  const soloRuns = playerData?.solo || [];
  const coopRuns = playerData?.coop || [];
  const hasRecords = soloRuns.length + coopRuns.length > 0;
  const visibleTabs = TABS.filter(({ tab }) => tab !== "coop" || coopRuns.length > 0);
  // ?tab=coop on an account without co-op runs falls back to solo
  const tab: Tab = requestedTab === "coop" && playerData && !coopRuns.length ? "solo" : requestedTab;

  const listedRuns = tab === "coop" ? coopRuns : soloRuns;
  const selectedIndex = Math.max(
    0,
    listedRuns.findIndex((run) => String(run.scheduleId) === seasonParam)
  );

  const selectTab = (next: Tab) => updateView({ tab: next, season: null });

  const selectRun = (index: number) =>
    updateView({ season: index > 0 ? listedRuns[index]?.scheduleId ?? null : null });

  const goToRun = useCallback(
    (run: StygianRun) => {
      const index = soloRuns.indexOf(run);
      updateView({ tab: "solo", season: index > 0 ? run.scheduleId : null });
      window.scrollTo(0, 0);
    },
    [soloRuns, updateView]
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
        const { insert = 0, replace = 0, merge = 0, keep = 0 } = data?.runs || {};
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
        setTimeout(fetchPlayerData, 2 * 60 * 1000 + 5000);
      }
    } catch (err: any) {
      const tooLarge = err?.response?.status === 400;
      setUploadStatus({
        type: "error",
        message: tooLarge ? "The file is too large (max 10 MB)." : "Upload failed.",
      });
    }

    if (uploadInput.current) uploadInput.current.value = "";
  };

  const uploadButton = isOwner && (
    <div className="sh-upload">
      <label className={cssJoin(["sh-btn", uploadStatus?.type === "pending" ? "disabled" : ""])}>
        Upload Irminsul export
        <input
          ref={uploadInput}
          type="file"
          accept=".json,application/json"
          disabled={uploadStatus?.type === "pending"}
          onChange={(event) => handleUpload(event.target.files)}
        />
      </label>
      {uploadStatus && (
        <span className={`sh-upload-status ${uploadStatus.type}`}>{uploadStatus.message}</span>
      )}
    </div>
  );

  const statsProps = {
    runs: soloRuns,
    bosses,
    releaseVersions: playerData?.releaseVersions,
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
        <p className="sh-empty">
          No Stygian Onslaught records uploaded for this UID.
          {isOwner && " Export your history with Irminsul and upload the .json file above."}
        </p>
      );
    }

    switch (tab) {
      case "tier":
        return <TierView {...statsProps} />;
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

  return (
    <div className="flex">
      <div id="content-container" className="w-100">
        <div className="content-block w-100 stygian-history-page">
          <StylizedContentBlock
            // @TODO: ill unlock gradient variant later when i add more UI
            // variant="gradient"
            revealCondition={!isLoading && namecardURL !== undefined}
            overrideImage={namecardURL || undefined}
          />
          <div className="relative sh-inner">
            <header className="sh-header">
              <h1>
                {translate("Stygian Onslaught")} records
                <span className="sh-uid">
                  UID <Link to={`/profile/${uid}`}>{uid}</Link>
                </span>
              </h1>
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
            {uploadButton}
            {content}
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
    </div>
  );
};
