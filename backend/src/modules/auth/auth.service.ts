import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";

import { prisma } from "../../infrastructure/database";
import { WorkspaceRole } from "../../generated/prisma/client";
import type { RegisterInput } from "./auth.validation";

export async function registerUser(input: RegisterInput) {
  const email = input.email.toLowerCase();
  const passwordHash = await bcrypt.hash(input.password, 12);

  const workspaceBase = input.workspaceName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const slug = `${workspaceBase || "workspace"}-${randomUUID().slice(0, 8)}`;

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: input.name,
        email,
        passwordHash
      }
    });

    const workspace = await tx.workspace.create({
      data: {
        name: input.workspaceName,
        slug,
        createdById: user.id
      }
    });

    await tx.workspaceMember.create({
      data: {
        userId: user.id,
        workspaceId: workspace.id,
        role: WorkspaceRole.OWNER
      }
    });

    return { user, workspace };
  });

  return {
    user: {
      id: result.user.id,
      name: result.user.name,
      email: result.user.email
    },
    workspace: result.workspace
  };
}