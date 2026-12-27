import React, { useContext } from "react";

import { Link } from "react-router-dom";
import { SessionDataContext } from "../../context/SessionData/SessionDataContext";

// where to upload, or what is missing to be able to
export const UploadHint: React.FC = () => {
  const { isAuthenticated, isFetching, boundAccounts } = useContext(SessionDataContext);

  if (isFetching) return null;

  if (!isAuthenticated) {
    return <>To upload your Stygian data you need to be logged in and have an account bound.</>;
  }

  // exports belong to an in-game UID, so not for Enka profiles
  const accounts = boundAccounts.filter(({ uid }) => /^\d+$/.test(`${uid}`));

  if (!accounts.length) {
    return <>To upload your Stygian data you need to bind your in-game account first.</>;
  }

  if (accounts.length === 1) {
    return (
      <>
        You can upload your data on{" "}
        <Link to={`/stygian/u/${accounts[0].uid}`}>your Stygian profile</Link>.
      </>
    );
  }

  return (
    <>
      You can upload your data on your Stygian profiles:{" "}
      {accounts.map(({ uid, playerInfo }, i) => (
        <React.Fragment key={uid}>
          {i > 0 && ", "}
          <Link to={`/stygian/u/${uid}`}>{playerInfo?.nickname || uid}</Link>
        </React.Fragment>
      ))}
      .
    </>
  );
};
