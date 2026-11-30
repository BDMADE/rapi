import { t } from "@/i18n";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  HelpCircle,
  Loader2,
  Mail,
  Pencil,
  Plus,
  RotateCw,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ConfirmDialog, Dialog, DialogContent, useToast } from "@/components/ui";
import { type EmailTemplateDto, api } from "@/lib/api";
import { cn } from "@/lib/utils";

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function slugifyCode(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function TemplateRowIcon({ template }: { template: EmailTemplateDto }) {
  if (template.code === "reset_password" || template.icon === "refresh") {
    return <RotateCw className="h-3.5 w-3.5 text-[#32324d]" strokeWidth={2.2} />;
  }
  if (template.code === "email_confirmation" || template.icon === "check") {
    return <Check className="h-3.5 w-3.5 text-[#32324d]" strokeWidth={2.5} />;
  }
  return <Mail className="h-3.5 w-3.5 text-[#32324d]" strokeWidth={2} />;
}

function RedAlertCircleIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="mx-auto h-6 w-6 shrink-0"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" fill="#d02b20" />
      <rect x="11" y="7" width="2" height="6.5" rx="1" fill="#ffffff" />
      <circle cx="12" cy="16.5" r="1.2" fill="#ffffff" />
    </svg>
  );
}

export function UsersPermissionsEmailTemplatesPage() {
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const templatesQuery = useQuery({
    queryKey: ["email-templates"],
    queryFn: api.listEmailTemplates,
  });

  // Modal state: either editing an existing template or creating a new custom template
  const [modalMode, setModalMode] = useState<"closed" | "create" | "edit">(
    "closed",
  );
  const [editingTemplate, setEditingTemplate] =
    useState<EmailTemplateDto | null>(null);
  const [templateToDelete, setTemplateToDelete] =
    useState<EmailTemplateDto | null>(null);
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);

  // Form fields
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [codeManuallyEdited, setCodeManuallyEdited] = useState(false);
  const [shipperName, setShipperName] = useState("Administration Panel");
  const [shipperEmail, setShipperEmail] = useState("no-reply@strapi.io");
  const [responseEmail, setResponseEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submittedAttempt, setSubmittedAttempt] = useState(false);

  const openCreateModal = () => {
    setEditingTemplate(null);
    setName("");
    setCode("");
    setCodeManuallyEdited(false);
    setShipperName("Administration Panel");
    setShipperEmail("no-reply@strapi.io");
    setResponseEmail("");
    setSubject("");
    setMessage("<p>" + "Hello " + "<%= USER.username %>,</p>\n\n<p>" + "Thanks." + "</p>");

    setSubmittedAttempt(false);
    setDiscardConfirmOpen(false);
    setModalMode("create");
  };

  const openEditModal = (tpl: EmailTemplateDto) => {
    setEditingTemplate(tpl);
    setName(tpl.name);
    setCode(tpl.code);
    setCodeManuallyEdited(true);
    setShipperName(tpl.shipperName);
    setShipperEmail(tpl.shipperEmail);
    setResponseEmail(tpl.responseEmail);
    setSubject(tpl.subject);
    setMessage(tpl.htmlBody);
    setSubmittedAttempt(false);
    setDiscardConfirmOpen(false);
    setModalMode("edit");
  };

  useEffect(() => {
    if (modalMode === "create" && !codeManuallyEdited) {
      setCode(slugifyCode(name));
    }
  }, [modalMode, name, codeManuallyEdited]);

  const isSystemTemplate =
    modalMode === "edit" && Boolean(editingTemplate?.isSystem);

  const isDirty = useMemo(() => {
    if (modalMode === "closed") return false;
    if (modalMode === "create") {
      return (
        name.trim().length > 0 ||
        subject.trim().length > 0 ||
        responseEmail.trim().length > 0 ||
        shipperName !== "Administration Panel" ||
        shipperEmail !== "no-reply@strapi.io"
      );
    }
    if (!editingTemplate) return false;
    return (
      name !== editingTemplate.name ||
      shipperName !== editingTemplate.shipperName ||
      shipperEmail !== editingTemplate.shipperEmail ||
      responseEmail !== editingTemplate.responseEmail ||
      subject !== editingTemplate.subject ||
      message !== editingTemplate.htmlBody
    );
  }, [
    modalMode,
    editingTemplate,
    name,
    shipperName,
    shipperEmail,
    responseEmail,
    subject,
    message,
  ]);

  // Validation
  const nameError =
    submittedAttempt && !isSystemTemplate && !name.trim()
      ? "This value is required."
      : null;
  const codeError =
    submittedAttempt && modalMode === "create" && slugifyCode(code).length < 2
      ? "Template code must be at least 2 characters."
      : null;
  const shipperEmailError =
    submittedAttempt &&
    shipperEmail.trim().length > 0 &&
    !SIMPLE_EMAIL_REGEX.test(shipperEmail.trim())
      ? "This is an invalid email."
      : submittedAttempt && !shipperEmail.trim()
        ? "This value is required."
        : null;
  const responseEmailError =
    submittedAttempt &&
    responseEmail.trim().length > 0 &&
    !SIMPLE_EMAIL_REGEX.test(responseEmail.trim()) &&
    !/^.+<[^\s@]+@[^\s@]+\.[^\s@]+>$/.test(responseEmail.trim())
      ? "This is an invalid email."
      : null;
  const subjectError =
    submittedAttempt && !subject.trim() ? "This value is required." : null;
  const messageError =
    submittedAttempt && !message.trim() ? "This value is required." : null;

  const saveTemplateMut = useMutation({
    mutationFn: async () => {
      if (modalMode === "create") {
        return api.createEmailTemplate({
          name: name.trim(),
          code: slugifyCode(code),
          shipperName: shipperName.trim(),
          shipperEmail: shipperEmail.trim(),
          responseEmail: responseEmail.trim(),
          subject: subject.trim(),
          htmlBody: message,
        });
      }
      return api.upsertEmailTemplate(editingTemplate!.code, {
        name: isSystemTemplate ? undefined : name.trim(),
        shipperName: shipperName.trim(),
        shipperEmail: shipperEmail.trim(),
        responseEmail: responseEmail.trim(),
        subject: subject.trim(),
        htmlBody: message,
      });
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ["email-templates"] });
      queryClient.invalidateQueries({ queryKey: ["audit-logs"] });
      setModalMode("closed");
      setEditingTemplate(null);
      setDiscardConfirmOpen(false);
      pushToast({
        title: modalMode === "create" ? "Template created" : "Saved",
        description: `Email template "${saved.name}" saved.`,
        tone: "success",
      });
    },
    onError: (e: Error) =>
      pushToast({
        title: t("Failed to save email template"),
        description: e.message,
        tone: "error",
      }),
  });

  const deleteTemplateMut = useMutation({
    mutationFn: (tplCode: string) => api.deleteEmailTemplate(tplCode),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["email-templates"] });
      queryClient.invalidateQueries({ queryKey: ["audit-logs"] });
      setTemplateToDelete(null);
      pushToast({
        title: t("Deleted"),
        description: t("Email template deleted."),
        tone: "success",
      });
    },
    onError: (e: Error) =>
      pushToast({
        title: t("Cannot delete template"),
        description: e.message,
        tone: "error",
      }),
  });

  const handleAttemptClose = () => {
    if (saveTemplateMut.isPending) return;
    if (isDirty) {
      setDiscardConfirmOpen(true);
    } else {
      setModalMode("closed");
      setEditingTemplate(null);
    }
  };

  const handleConfirmDiscard = () => {
    setDiscardConfirmOpen(false);
    setModalMode("closed");
    setEditingTemplate(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedAttempt(true);

    const invalidShipper =
      !shipperEmail.trim() || !SIMPLE_EMAIL_REGEX.test(shipperEmail.trim());
    const invalidResponse =
      responseEmail.trim().length > 0 &&
      !SIMPLE_EMAIL_REGEX.test(responseEmail.trim()) &&
      !/^.+<[^\s@]+@[^\s@]+\.[^\s@]+>$/.test(responseEmail.trim());

    if (
      (!isSystemTemplate && !name.trim()) ||
      (modalMode === "create" && slugifyCode(code).length < 2) ||
      invalidShipper ||
      invalidResponse ||
      !subject.trim() ||
      !message.trim()
    ) {
      return;
    }

    saveTemplateMut.mutate();
  };

  const templates = templatesQuery.data ?? [];

  return (
    <div className="min-h-screen bg-[#f6f6f9]">
      <div className="mx-auto max-w-[1200px] px-10 pt-8 pb-14">
        {/* Top Header (Matches Screenshot 1 + Add new template action) */}
        <div className="mb-7 flex items-center justify-between gap-4">
          <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
            {t("Email templates")}
          </h1>

          <div className="flex items-center gap-2">
            <a
              href="https://docs.strapi.io/user-docs/users-roles-permissions/configuring-users-permissions-plugin-settings#configuring-email-templates"
              target="_blank"
              rel="noreferrer"
              aria-label={t("Email templates documentation")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d]"
            >
              <HelpCircle className="h-4 w-4" />
            </a>

            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex h-9 items-center gap-2 rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] cursor-pointer"
            >
              <Plus className="h-4 w-4" strokeWidth={2.3} />
              <span>{t("Add new template")}</span>
            </button>
          </div>
        </div>

        {/* Email Templates Table Card (Matches Screenshot 1) */}
        <div className="overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
          {templatesQuery.isLoading ? (
            <div className="px-6 py-14 text-center text-[13px] text-[#666687]">
              {t("Loading email templates...")}
            </div>
          ) : templates.length === 0 ? (
            <div className="px-6 py-14 text-center text-[13px] text-[#666687]">
              {t("No email templates found.")}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#eaeaef] text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                    <th className="w-[56px] py-4 pr-2 pl-6" />
                    <th className="px-3 py-4">{t("NAME")}</th>
                    <th className="w-[104px] px-6 py-4 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f0f5] text-[13px] text-[#32324d]">
                  {templates.map((tpl) => (
                    <tr
                      key={tpl.code}
                      onClick={() => openEditModal(tpl)}
                      className="cursor-pointer transition-colors hover:bg-[#fafafd]"
                    >
                      <td className="py-4 pr-2 pl-6">
                        <span className="inline-flex items-center justify-center">
                          <TemplateRowIcon template={tpl} />
                        </span>
                      </td>
                      <td className="px-3 py-4 font-normal text-[#32324d]">
                        <span>{tpl.name}</span>
                      </td>
                      <td
                        className="px-6 py-4 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(tpl)}
                            aria-label={`Edit ${tpl.name}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#666687] transition-colors hover:bg-[#fdf2ed] hover:text-[#b7410e] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>

                          {!tpl.isSystem && (
                            <button
                              type="button"
                              onClick={() => setTemplateToDelete(tpl)}
                              aria-label={`Delete ${tpl.name}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#666687] transition-colors hover:bg-[#fcecea] hover:text-[#d02b20] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* =================================================================== */}
      {/* Edit / Add Email Template Modal (Matches Screenshots 2 & 3!)        */}
      {/* =================================================================== */}
      <Dialog
        open={modalMode !== "closed"}
        onOpenChange={(open) => {
          if (!open) handleAttemptClose();
        }}
      >
        <DialogContent
          hideHeader
          title={
            modalMode === "create" ? "Add email template" : "Edit email template"
          }
          overlayClassName="z-[60] bg-[#212134]/35"
          className="z-[70] max-w-[740px] overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white p-0 shadow-[0_8px_32px_rgba(33,33,52,0.18)]"
        >
          <form onSubmit={handleSubmit}>
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#eaeaef] bg-white px-6 py-4">
              <div className="flex items-center text-[13px] leading-5">
                <span className="font-normal text-[#32324d]">
                  {modalMode === "create"
                    ? "Add email template"
                    : "Edit email template"}
                </span>
                <span className="mx-2 text-[#666687]">/</span>
                <span className="font-bold text-[#32324d]">
                  {modalMode === "create"
                    ? name.trim() || "New template"
                    : editingTemplate?.name ?? ""}
                </span>
              </div>

              <button
                type="button"
                onClick={handleAttemptClose}
                aria-label={t("Close modal")}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="max-h-[74vh] space-y-4 overflow-y-auto bg-white px-7 py-6">
              {/* Custom Template Name + Code Row (hidden on fixed system templates so Screenshots 2 & 3 match pixel-for-pixel!) */}
              {!isSystemTemplate && (
                <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="tpl-custom-name"
                      className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
                    >
                      {t("Template name")}<span className="ml-0.5 text-[#d02b20]">*</span>
                    </label>
                    <input
                      id="tpl-custom-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t("e.g. Welcome onboarding")}
                      className={cn(
                        "h-10 w-full rounded-[4px] border bg-white px-4 text-[13px] text-[#32324d] placeholder:text-[#666687] transition-colors focus:outline-none",
                        nameError
                          ? "border-[#d02b20] focus:border-[#d02b20] focus:ring-1 focus:ring-[#d02b20]"
                          : "border-[#dcdce4] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e]",
                      )}
                    />
                    {nameError && (
                      <p className="mt-1 text-[11px] text-[#d02b20]">
                        {nameError}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="tpl-custom-code"
                      className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
                    >
                      Template code
                      {modalMode === "create" && (
                        <span className="ml-0.5 text-[#d02b20]">*</span>
                      )}
                    </label>
                    <input
                      id="tpl-custom-code"
                      type="text"
                      disabled={modalMode === "edit"}
                      value={code}
                      onChange={(e) => {
                        setCodeManuallyEdited(true);
                        setCode(e.target.value);
                      }}
                      placeholder={t("e.g. welcome_onboarding")}
                      className={cn(
                        "h-10 w-full rounded-[4px] border px-4 text-[13px] transition-colors focus:outline-none",
                        modalMode === "edit"
                          ? "cursor-not-allowed border-[#dcdce4] bg-[#eaeaef] text-[#666687]"
                          : codeError
                            ? "border-[#d02b20] bg-white text-[#32324d] focus:border-[#d02b20] focus:ring-1 focus:ring-[#d02b20]"
                            : "border-[#dcdce4] bg-white text-[#32324d] placeholder:text-[#666687] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e]",
                      )}
                    />
                    {codeError && (
                      <p className="mt-1 text-[11px] text-[#d02b20]">
                        {codeError}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* 2x2 Grid: Shipper name, Shipper email, Response email, Subject */}
              <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="tpl-shipper-name"
                    className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
                  >
                    {t("Shipper name")}
                  </label>
                  <input
                    id="tpl-shipper-name"
                    type="text"
                    value={shipperName}
                    onChange={(e) => setShipperName(e.target.value)}
                    className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-4 text-[13px] text-[#32324d] placeholder:text-[#666687] transition-colors focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="tpl-shipper-email"
                    className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
                  >
                    {t("Shipper email")}
                  </label>
                  <input
                    id="tpl-shipper-email"
                    type="text"
                    value={shipperEmail}
                    onChange={(e) => setShipperEmail(e.target.value)}
                    className={cn(
                      "h-10 w-full rounded-[4px] border bg-white px-4 text-[13px] text-[#32324d] placeholder:text-[#666687] transition-colors focus:outline-none",
                      shipperEmailError
                        ? "border-[#d02b20] focus:border-[#d02b20] focus:ring-1 focus:ring-[#d02b20]"
                        : "border-[#dcdce4] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e]",
                    )}
                  />
                  {shipperEmailError && (
                    <p className="mt-1 text-[11px] text-[#d02b20]">
                      {shipperEmailError}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="tpl-response-email"
                    className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
                  >
                    {t("Response email")}
                  </label>
                  <input
                    id="tpl-response-email"
                    type="text"
                    value={responseEmail}
                    onChange={(e) => setResponseEmail(e.target.value)}
                    className={cn(
                      "h-10 w-full rounded-[4px] border bg-white px-4 text-[13px] text-[#32324d] placeholder:text-[#666687] transition-colors focus:outline-none",
                      responseEmailError
                        ? "border-[#d02b20] focus:border-[#d02b20] focus:ring-1 focus:ring-[#d02b20]"
                        : "border-[#dcdce4] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e]",
                    )}
                  />
                  {responseEmailError && (
                    <p className="mt-1 text-[11px] text-[#d02b20]">
                      {responseEmailError}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="tpl-subject"
                    className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
                  >
                    {t("Subject")}
                  </label>
                  <input
                    id="tpl-subject"
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className={cn(
                      "h-10 w-full rounded-[4px] border bg-white px-4 text-[13px] text-[#32324d] placeholder:text-[#666687] transition-colors focus:outline-none",
                      subjectError
                        ? "border-[#d02b20] focus:border-[#d02b20] focus:ring-1 focus:ring-[#d02b20]"
                        : "border-[#dcdce4] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e]",
                    )}
                  />
                  {subjectError && (
                    <p className="mt-1 text-[11px] text-[#d02b20]">
                      {subjectError}
                    </p>
                  )}
                </div>
              </div>

              {/* Message Textarea */}
              <div>
                <label
                  htmlFor="tpl-message"
                  className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
                >
                  {t("Message")}
                </label>
                <textarea
                  id="tpl-message"
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className={cn(
                    "min-h-[124px] w-full rounded-[4px] border bg-white px-4 py-3 text-[13px] leading-5 text-[#32324d] transition-colors focus:outline-none",
                    messageError
                      ? "border-[#d02b20] focus:border-[#d02b20] focus:ring-1 focus:ring-[#d02b20]"
                      : "border-[#dcdce4] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e]",
                  )}
                />
                {messageError && (
                  <p className="mt-1 text-[11px] text-[#d02b20]">
                    {messageError}
                  </p>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-[#eaeaef] bg-[#f6f6f9]/85 px-6 py-3.5">
              <button
                type="button"
                onClick={handleAttemptClose}
                className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] transition-colors hover:bg-[#f6f6f9] cursor-pointer"
              >
                {t("Cancel")}
              </button>

              <button
                type="submit"
                disabled={saveTemplateMut.isPending}
                className="inline-flex h-9 items-center justify-center gap-2 rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] disabled:opacity-60 cursor-pointer"
              >
                {saveTemplateMut.isPending && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>{t("Finish")}</span>
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Unsaved Changes Confirmation Dialog */}
      <Dialog
        open={discardConfirmOpen}
        onOpenChange={(open) => !open && setDiscardConfirmOpen(false)}
      >
        <DialogContent
          hideHeader
          title={t("Confirmation")}
          overlayClassName="z-[80] bg-[#212134]/40"
          className="z-[90] max-w-[420px] rounded-[4px] border border-[#eaeaef] bg-white p-6 shadow-[0_12px_40px_rgba(33,33,52,0.28)]"
        >
          <div>
            <h3 className="text-center text-[18px] leading-6 font-bold text-[#32324d]">
              {t("Confirmation")}
            </h3>
            <div className="mt-5">
              <RedAlertCircleIcon />
            </div>
            <p className="mt-3 text-center text-[13px] leading-5 text-[#32324d]">
              You have unsaved changes. Are you sure you want to close? All your
              modifications will be lost.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDiscardConfirmOpen(false)}
                className="inline-flex h-9 w-full items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] transition-colors hover:bg-[#f6f6f9] cursor-pointer"
              >
                {t("Cancel")}
              </button>
              <button
                type="button"
                onClick={handleConfirmDiscard}
                className="inline-flex h-9 w-full items-center justify-center rounded-[4px] bg-[#d02b20] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#b72b1a] cursor-pointer"
              >
                {t("Confirm")}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Custom Template Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(templateToDelete)}
        onOpenChange={(open) => !open && setTemplateToDelete(null)}
        title={t("Confirmation")}
        description={`Are you sure you want to delete the "${templateToDelete?.name ?? ""}" email template?`}
        confirmLabel="Confirm"
        loading={deleteTemplateMut.isPending}
        onConfirm={() => {
          if (templateToDelete) {
            deleteTemplateMut.mutate(templateToDelete.code);
          }
        }}
      />
    </div>
  );
}
