import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { POSITIONS, type Account, type Position } from "./types";
import { canSubmitFollowUpDispatched, canWorkFollowUpDispatched, FOLLOW_UP_SESSION_SCOPE } from "./follow-up-dispatched";

type Row = {
  id: string;
  name: string;
  email: string;
  position_name: string;
  created_at: string;
};

function toAccount(row: Row): Account {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    position: (POSITIONS.includes(row.position_name as Position)
      ? row.position_name
      : "Customer Service") as Position,
    createdAt: row.created_at,
  };
}

/** Daftar akun (tanpa password) — dipakai di halaman Kelola Akun. */
export const listAccounts = createServerFn({ method: "GET" }).handler(async (): Promise<Account[]> => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("app_accounts")
    .select("id,name,email,position_name,created_at")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => toAccount(r as Row));
});

/** Login email + password. Password dicek di database (hash bcrypt). */
export const loginAccount = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z.object({ email: z.string().email(), password: z.string().min(1) }).parse(data),
  )
  .handler(async ({ data }): Promise<{ account: Account; cctvBackupSession: string | null; followUpSession: string | null } | null> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin.rpc("app_account_login", {
      p_email: data.email,
      p_password: data.password,
    });
    if (error) throw new Error(error.message);
    if (!row) return null;
    const account = toAccount(row as unknown as Row);
    const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
    const cctvBackupSession = secret && account.position === "Admin Fulfillment"
      ? await (await import("./cctv-backup-session.server")).issueCctvBackupSession(secret, account.id)
      : null;
    const followUpSession = secret && (canSubmitFollowUpDispatched(account.position) || canWorkFollowUpDispatched(account.position))
      ? await (await import("./cctv-backup-session.server")).issueScopedAccountSession(secret, account.id, FOLLOW_UP_SESSION_SCOPE)
      : null;
    return { account, cctvBackupSession, followUpSession };
  });

/** Buat akun baru (dipakai Koordinator di halaman Kelola Akun). */
export const createAccount = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        name: z.string().min(3),
        email: z.string().email(),
        password: z.string().min(6),
        position: z.enum(POSITIONS),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<Account> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin.rpc("app_account_create", {
      p_name: data.name,
      p_email: data.email,
      p_password: data.password,
      p_position: data.position,
    });
    if (error) {
      if (error.message.includes("app_accounts_email_key")) {
        throw new Error("Email sudah terdaftar");
      }
      throw new Error(error.message);
    }
    return toAccount(row as unknown as Row);
  });

/** Reset / perbarui kata sandi akun (dipakai Koordinator di halaman Kelola Akun). */
export const resetAccountPassword = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z.object({ id: z.string().uuid(), password: z.string().min(6) }).parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc(
      "app_account_reset_password" as "app_account_login",
      { p_id: data.id, p_password: data.password } as unknown as { p_email: string; p_password: string },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Ubah posisi/role akun (dipakai Koordinator di halaman Kelola Akun). */
export const updateAccountPosition = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z.object({ id: z.string().uuid(), position: z.enum(POSITIONS) }).parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("app_accounts")
      .update({ position_name: data.position })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Hapus akun. */
export const deleteAccount = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("app_accounts").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
