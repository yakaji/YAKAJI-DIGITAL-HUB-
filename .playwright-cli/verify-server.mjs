import path from "node:path";
import express from "express";
import { createApiExpressApp } from "../server/express-app.ts";
import { buildSessionCookie, signSessionToken } from "../server/auth-utils.ts";
import { ensureMultiAdminBootstrapped, findAdminAccountByUserOrEmail } from "../server/multi-admin.ts";
import { PRIMARY_OWNER_ADMIN_ID, PRIMARY_OWNER_EMAIL, PRIMARY_OWNER_USER_ID } from "../src/utils/multiAdmin.ts";

const root = express();
root.get("/__verify-owner-session", async (req, res) => {
  await ensureMultiAdminBootstrapped();
  const owner = await findAdminAccountByUserOrEmail(PRIMARY_OWNER_USER_ID, PRIMARY_OWNER_EMAIL);
  const token = signSessionToken({
    userId: PRIMARY_OWNER_USER_ID,
    email: PRIMARY_OWNER_EMAIL,
    name: owner?.fullName || "Yakaji Hub Owner",
    role: "admin",
    isAdmin: true,
    isPrimaryOwner: true,
    adminId: PRIMARY_OWNER_ADMIN_ID,
    adminRoleId: "primary_owner",
    adminRoleName: "Primary Owner Admin",
    sessionVersion: owner?.sessionVersion || 1,
    adminSessionIssuedAt: Date.now(),
  });
  res.append("Set-Cookie", buildSessionCookie(token, req));
  res.redirect(302, "/");
});

root.use(createApiExpressApp());
const distDir = path.resolve("dist");
root.use(express.static(distDir));
root.use((_req, res) => {
  res.sendFile(path.join(distDir, "index.html"));
});

const server = root.listen(3106, "127.0.0.1", () => {
  console.log("VERIFY_SERVER_READY");
});
process.on("SIGTERM", () => server.close(() => process.exit(0)));
