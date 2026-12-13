"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import {
  Box,
  Typography,
  Card,
  CardContent,
  CardHeader,
  Button,
  IconButton,
  Chip,
  Avatar,
  Skeleton,
  Switch,
  TextField,
  Select,
  MenuItem,
  FormControl,
  Tabs,
  Tab,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Tooltip,
  CircularProgress,
  Divider,
  LinearProgress,
  Checkbox,
  FormControlLabel,
  Alert,
} from "@mui/material";
import {
  ArrowBack as ArrowBackIcon,
  Save as SaveIcon,
  OpenInNew as OpenInNewIcon,
  DeleteOutlined as DeleteOutlineIcon,
  Add as AddIcon,
  CloudUploadOutlined as CloudUploadIcon,
  PhotoLibraryOutlined as PhotoLibraryIcon,
  VideoLibraryOutlined as VideoLibraryIcon,
  LanguageOutlined as GlobeIcon,
  Search as SearchIcon,
  ArticleOutlined as ArticleIcon,
  Close as CloseIcon,
  AutoAwesomeOutlined as SparklesIcon,
  CheckCircleOutlined as CheckCircleIcon,
  PlaylistAddOutlined as PlaylistAddIcon,
  PhotoCameraOutlined as CameraIcon,
  MovieOutlined as MovieIcon,
  TuneOutlined as TuneIcon,
  ShareOutlined as ShareIcon,
  SmartToyOutlined as SmartToyIcon,
  CheckBoxOutlined as CheckBoxIcon,
  CheckBoxOutlineBlankOutlined as CheckBoxBlankIcon,
  ContentPasteOutlined as ContentPasteIcon,
  LinkOutlined as LinkIcon,
  StorageOutlined as StorageIcon,
  CloudSyncOutlined as CloudSyncIcon,
  DarkMode as DarkModeIcon,
  LightMode as LightModeIcon,
  TravelExploreOutlined as TravelExploreIcon,
} from "@mui/icons-material";
import { toast } from "sonner";
import { useAdminTheme } from "@/components/admin/mui-theme-provider";


interface MediaItem {
  _id: string;
  type: "photo" | "video";
  url: string;
  thumbnail?: string;
  title: string;
  alt: string;
  keywords?: string[];
  order: number;
  isExternal?: boolean;
}

interface SubPageSeoData {
  metaTitle?: string;
  metaDescription?: string;
  metaKeywords?: string[];
  heading?: string;
  introText?: string;
}

interface ModelData {
  _id: string;
  name: string;
  slug: string;
  metaTitle: string;
  metaDescription: string;
  metaKeywords: string[];
  canonicalUrl: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  twitterTitle: string;
  twitterDescription: string;
  twitterImage: string;
  robotsDirective: string;
  focusKeyphrase: string;
  cornerstone: boolean;
  photosSeo?: SubPageSeoData;
  videosSeo?: SubPageSeoData;
  bio: string;
  aboutContent?: string;
  profileImage: string;
  coverImage: string;
  media: MediaItem[];
  tags: string[];
  category: string;
  country?: string;
  status: "draft" | "published";
  featured: boolean;
  reviewed?: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function ModelManagementPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const isAdmin = (session?.user as any)?.role === "admin";
  const modelId = params.id as string;

  const { mode, toggleMode } = useAdminTheme();
  const isDark = mode === "dark";

  const cardBg = isDark ? "#0f1422" : "#ffffff";
  const cardBorder = isDark ? "rgba(255, 255, 255, 0.08)" : "#e2e8f0";
  const subcardBg = isDark ? "rgba(255, 255, 255, 0.03)" : "#f8fafc";
  const textPrimary = isDark ? "#f8fafc" : "#0f172a";
  const textSecondary = isDark ? "#94a3b8" : "#64748b";
  const textLabel = isDark ? "#cbd5e1" : "#334155";
  const dividerBorder = isDark ? "rgba(255, 255, 255, 0.08)" : "#f1f5f9";

  const [model, setModel] = useState<ModelData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("general");
  const hasInitializedTab = useRef(false);

  useEffect(() => {
    if (session?.user && !hasInitializedTab.current) {
      hasInitializedTab.current = true;
      const hashTab =
        typeof window !== "undefined"
          ? window.location.hash.replace("#", "")
          : "";
      const validTabs = [
        "general",
        "seo",
        "photos-seo",
        "videos-seo",
        "media",
      ];
      if (hashTab && validTabs.includes(hashTab)) {
        setActiveTab(hashTab);
        return;
      }
      const role = (session.user as any).role;
      if (role === "admin") {
        setActiveTab("general");
      } else {
        setActiveTab("media");
      }
    }
  }, [session]);

  const handleTabChange = (val: string) => {
    setActiveTab(val);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${val}`);
    }
  };

  // Tag & Keyword inputs
  const [tagInput, setTagInput] = useState("");
  const [keywordInput, setKeywordInput] = useState("");
  const [photoKeywordInput, setPhotoKeywordInput] = useState("");
  const [videoKeywordInput, setVideoKeywordInput] = useState("");
  const [bulkKeywordsOpen, setBulkKeywordsOpen] = useState(false);
  const [bulkKeywordsText, setBulkKeywordsText] = useState("");
  const [bulkKeywordsTarget, setBulkKeywordsTarget] = useState<
    "main" | "photos" | "videos"
  >("main");

  // Direct URL Media Modal
  const [mediaDialogOpen, setMediaDialogOpen] = useState(false);
  const [directMediaAdding, setDirectMediaAdding] = useState(false);
  const [newMedia, setNewMedia] = useState({
    type: "photo" as "photo" | "video",
    url: "",
    thumbnail: "",
    title: "",
    alt: "",
    keywords: "",
    isExternal: true,
  });

  // Media File Upload Dialog
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadType, setUploadType] = useState<"photo" | "video">("photo");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadPreview, setUploadPreview] = useState<string>("");
  const [uploadForm, setUploadForm] = useState({
    title: "",
    alt: "",
    keywords: "",
    videoUrl: "",
    thumbnailUrl: "",
    thumbnailFile: null as File | null,
    thumbnailPreview: "",
  });

  // Delete Media Dialog State
  const [deleteMediaDialogOpen, setDeleteMediaDialogOpen] = useState(false);
  const [mediaToDelete, setMediaToDelete] = useState<MediaItem | null>(null);

  // Avatar & Cover Upload states
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  // Bulk Upload Photo with Links State (Direct, No AI)
  const [bulkLinksDialogOpen, setBulkLinksDialogOpen] = useState(false);
  const [bulkLinksText, setBulkLinksText] = useState("");
  const [bulkLinksUploading, setBulkLinksUploading] = useState(false);
  const [bulkLinksError, setBulkLinksError] = useState("");

  // AI Crawl Import States
  const [crawlTargetType, setCrawlTargetType] = useState<"all" | "photo">("all");
  const [crawlDialogOpen, setCrawlDialogOpen] = useState(false);
  const [crawlMode, setCrawlMode] = useState<"url" | "paste" | "google_social">("url");
  const [crawlUrl, setCrawlUrl] = useState("");
  const [pastedHtml, setPastedHtml] = useState("");
  const [crawling, setCrawling] = useState(false);
  const [crawlError, setCrawlError] = useState("");
  const [crawlPreviewOpen, setCrawlPreviewOpen] = useState(false);
  const [crawledItems, setCrawledItems] = useState<
    {
      type: "photo" | "video";
      url: string;
      thumbnail?: string;
      title?: string;
      seoTitle?: string;
      keywords?: string;
      selected: boolean;
    }[]
  >([]);
  const [importingCrawled, setImportingCrawled] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [uploadingToDbIndices, setUploadingToDbIndices] = useState<number[]>([]);
  const [uploadingAllToDb, setUploadingAllToDb] = useState(false);
  const [uploadAllProgress, setUploadAllProgress] = useState({ current: 0, total: 0 });

  const fetchModel = useCallback(async () => {
    try {
      const res = await fetch(`/api/models/${modelId}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setModel(data.model);
    } catch {
      toast.error("Failed to load model details");
      router.push("/admin/models");
    } finally {
      setLoading(false);
    }
  }, [modelId, router]);

  useEffect(() => {
    fetchModel();
  }, [fetchModel]);

  const updateField = (field: keyof ModelData, value: unknown) => {
    if (!model) return;
    setModel({ ...model, [field]: value });
  };

  const updatePhotosSeo = (field: keyof SubPageSeoData, value: unknown) => {
    if (!model) return;
    setModel({
      ...model,
      photosSeo: {
        ...(model.photosSeo || {}),
        [field]: value,
      },
    });
  };

  const updateVideosSeo = (field: keyof SubPageSeoData, value: unknown) => {
    if (!model) return;
    setModel({
      ...model,
      videosSeo: {
        ...(model.videosSeo || {}),
        [field]: value,
      },
    });
  };

  const handleSave = async () => {
    if (!model) return;

    if (model.metaTitle && model.metaTitle.length > 60) {
      toast.error(
        `Meta title is too long (${model.metaTitle.length}/60 chars). Maximum allowed is 60.`
      );
      return;
    }
    if (model.metaDescription && model.metaDescription.length > 155) {
      toast.error(
        `Meta description is too long (${model.metaDescription.length}/155 chars). Maximum allowed is 155.`
      );
      return;
    }
    if (model.photosSeo?.metaTitle && model.photosSeo.metaTitle.length > 60) {
      toast.error(
        `Photos meta title is too long (${model.photosSeo.metaTitle.length}/60 chars). Maximum allowed is 60.`
      );
      return;
    }
    if (
      model.photosSeo?.metaDescription &&
      model.photosSeo.metaDescription.length > 155
    ) {
      toast.error(
        `Photos meta description is too long (${model.photosSeo.metaDescription.length}/155 chars). Maximum allowed is 155.`
      );
      return;
    }
    if (model.videosSeo?.metaTitle && model.videosSeo.metaTitle.length > 60) {
      toast.error(
        `Videos meta title is too long (${model.videosSeo.metaTitle.length}/60 chars). Maximum allowed is 60.`
      );
      return;
    }
    if (
      model.videosSeo?.metaDescription &&
      model.videosSeo.metaDescription.length > 155
    ) {
      toast.error(
        `Videos meta description is too long (${model.videosSeo.metaDescription.length}/155 chars). Maximum allowed is 155.`
      );
      return;
    }

    setSaving(true);
    try {
      const cleanedModel = {
        ...model,
        metaTitle: model.metaTitle
          ? model.metaTitle
              .replace(
                /(?:\s*(?:[|\-–—:]|\bon\b)\s*(?:vixn(?:\.fun)?|VIXN(?:\.FUN)?))+\s*$/i,
                ""
              )
              .trim()
          : model.metaTitle,
        ogTitle: model.ogTitle
          ? model.ogTitle
              .replace(
                /(?:\s*(?:[|\-–—:]|\bon\b)\s*(?:vixn(?:\.fun)?|VIXN(?:\.FUN)?))+\s*$/i,
                ""
              )
              .trim()
          : model.ogTitle,
        photosSeo: model.photosSeo
          ? {
              ...model.photosSeo,
              metaTitle: model.photosSeo.metaTitle
                ? model.photosSeo.metaTitle
                    .replace(
                      /(?:\s*(?:[|\-–—:]|\bon\b)\s*(?:vixn(?:\.fun)?|VIXN(?:\.FUN)?))+\s*$/i,
                      ""
                    )
                    .trim()
                : model.photosSeo.metaTitle,
            }
          : model.photosSeo,
        videosSeo: model.videosSeo
          ? {
              ...model.videosSeo,
              metaTitle: model.videosSeo.metaTitle
                ? model.videosSeo.metaTitle
                    .replace(
                      /(?:\s*(?:[|\-–—:]|\bon\b)\s*(?:vixn(?:\.fun)?|VIXN(?:\.FUN)?))+\s*$/i,
                      ""
                    )
                    .trim()
                : model.videosSeo.metaTitle,
            }
          : model.videosSeo,
      };

      const res = await fetch(`/api/models/${modelId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cleanedModel),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to update");
      }

      const data = await res.json();
      setModel(data.model);
      toast.success("All model changes saved successfully!");
    } catch (err: any) {
      toast.error(err.message || "Failed to save changes");
    } finally {
      setSaving(false);
    }
  };

  // Tags Management
  const handleAddTag = () => {
    if (!tagInput.trim() || !model) return;
    const tag = tagInput.trim().toLowerCase();
    if (!model.tags.includes(tag)) {
      updateField("tags", [...model.tags, tag]);
    }
    setTagInput("");
  };

  const handleRemoveTag = (tag: string) => {
    if (!model) return;
    updateField(
      "tags",
      model.tags.filter((t) => t !== tag)
    );
  };

  // Keyword Management
  const handleAddKeyword = () => {
    if (!keywordInput.trim() || !model) return;
    const kw = keywordInput.trim().toLowerCase();
    if (!model.metaKeywords.includes(kw)) {
      updateField("metaKeywords", [...model.metaKeywords, kw]);
    }
    setKeywordInput("");
  };

  const handleRemoveKeyword = (kw: string) => {
    if (!model) return;
    updateField(
      "metaKeywords",
      model.metaKeywords.filter((k) => k !== kw)
    );
  };

  const handleAddPhotoKeyword = () => {
    if (!photoKeywordInput.trim() || !model) return;
    const kw = photoKeywordInput.trim().toLowerCase();
    const current = model.photosSeo?.metaKeywords || [];
    if (!current.includes(kw)) {
      updatePhotosSeo("metaKeywords", [...current, kw]);
    }
    setPhotoKeywordInput("");
  };

  const handleRemovePhotoKeyword = (kw: string) => {
    if (!model) return;
    const current = model.photosSeo?.metaKeywords || [];
    updatePhotosSeo(
      "metaKeywords",
      current.filter((k) => k !== kw)
    );
  };

  const handleAddVideoKeyword = () => {
    if (!videoKeywordInput.trim() || !model) return;
    const kw = videoKeywordInput.trim().toLowerCase();
    const current = model.videosSeo?.metaKeywords || [];
    if (!current.includes(kw)) {
      updateVideosSeo("metaKeywords", [...current, kw]);
    }
    setVideoKeywordInput("");
  };

  const handleRemoveVideoKeyword = (kw: string) => {
    if (!model) return;
    const current = model.videosSeo?.metaKeywords || [];
    updateVideosSeo(
      "metaKeywords",
      current.filter((k) => k !== kw)
    );
  };

  const handleAddBulkKeywords = () => {
    if (!bulkKeywordsText.trim() || !model) return;
    const parsed = bulkKeywordsText
      .split(/\r?\n|,/)
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);

    if (bulkKeywordsTarget === "photos") {
      const current = model.photosSeo?.metaKeywords || [];
      const newKeywords = Array.from(new Set([...current, ...parsed]));
      updatePhotosSeo("metaKeywords", newKeywords);
      toast.success(
        `Added ${newKeywords.length - current.length} photo keywords`
      );
    } else if (bulkKeywordsTarget === "videos") {
      const current = model.videosSeo?.metaKeywords || [];
      const newKeywords = Array.from(new Set([...current, ...parsed]));
      updateVideosSeo("metaKeywords", newKeywords);
      toast.success(
        `Added ${newKeywords.length - current.length} video keywords`
      );
    } else {
      const current = model.metaKeywords || [];
      const newKeywords = Array.from(new Set([...current, ...parsed]));
      updateField("metaKeywords", newKeywords);
      toast.success(`Added ${newKeywords.length - current.length} keywords`);
    }

    setBulkKeywordsText("");
    setBulkKeywordsOpen(false);
  };

  // Media Direct URL Add
  const handleAddMedia = async () => {
    if (!newMedia.url.trim()) {
      toast.error(
        newMedia.type === "video"
          ? "Video stream / redirect URL is required"
          : "Photo URL is required"
      );
      return;
    }
    setDirectMediaAdding(true);
    try {
      const res = await fetch(`/api/models/${modelId}/media`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newMedia,
          isExternal: newMedia.type === "video" ? true : newMedia.isExternal,
        }),
      });

      if (!res.ok) throw new Error();
      const data = await res.json();
      setModel(data.model);
      setNewMedia({
        type: "photo",
        url: "",
        thumbnail: "",
        title: "",
        alt: "",
        keywords: "",
        isExternal: true,
      });
      setMediaDialogOpen(false);
      toast.success("Media item added to gallery");
    } catch {
      toast.error("Failed to add media item");
    } finally {
      setDirectMediaAdding(false);
    }
  };

  // Media File Upload
  const handleSelectUploadFile = (file: File | null) => {
    if (!file) {
      setUploadFile(null);
      setUploadPreview("");
      return;
    }
    if (file.type.startsWith("video/")) {
      toast.error(
        "Direct video uploads are disabled. Videos must be linked via external redirect URL."
      );
      return;
    }
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file (JPG, PNG, WebP).");
      return;
    }
    setUploadFile(file);
    const objectUrl = URL.createObjectURL(file);
    setUploadPreview(objectUrl);

    const cleanName = file.name
      .replace(/\.[^/.]+$/, "")
      .replace(/[-_]/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());

    setUploadForm((prev) => ({
      ...prev,
      title: prev.title || cleanName,
      alt: prev.alt || `${model?.name || "Model"} exclusive photoshoot`,
    }));
  };

  const handleSelectThumbnailFile = (file: File | null) => {
    if (!file) {
      setUploadForm((prev) => ({
        ...prev,
        thumbnailFile: null,
        thumbnailPreview: "",
      }));
      return;
    }
    if (!file.type.startsWith("image/")) {
      toast.error("Poster thumbnail must be an image file.");
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setUploadForm((prev) => ({
      ...prev,
      thumbnailFile: file,
      thumbnailPreview: objectUrl,
    }));
  };

  const handlePerformUpload = async () => {
    if (uploadType === "photo") {
      if (!uploadFile) {
        toast.error("Please select an image file to upload");
        return;
      }
      setUploading(true);
      try {
        const formData = new FormData();
        formData.append("file", uploadFile);

        const res = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });

        if (!res.ok) {
          const data = await res.json();
          toast.error(data.error || "Image upload failed");
          return;
        }

        const data = await res.json();

        const mediaRes = await fetch(`/api/models/${modelId}/media`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "photo",
            url: data.url,
            title: uploadForm.title.trim() || data.filename,
            alt: uploadForm.alt.trim() || `${model?.name || "Model"} photo`,
            keywords: uploadForm.keywords.trim(),
            isExternal: false,
          }),
        });

        if (!mediaRes.ok) throw new Error();

        const mediaData = await mediaRes.json();
        setModel(mediaData.model);
        setUploadDialogOpen(false);
        setUploadFile(null);
        setUploadPreview("");
        setUploadForm({
          title: "",
          alt: "",
          keywords: "",
          videoUrl: "",
          thumbnailUrl: "",
          thumbnailFile: null,
          thumbnailPreview: "",
        });
        toast.success("Photo uploaded and added to media set!");
      } catch {
        toast.error("Failed to upload photo");
      } finally {
        setUploading(false);
      }
    } else {
      if (!uploadForm.videoUrl.trim()) {
        toast.error("Please enter a video streaming or redirect URL");
        return;
      }

      setUploading(true);
      try {
        let finalThumbnailUrl = uploadForm.thumbnailUrl.trim();

        if (uploadForm.thumbnailFile) {
          const thumbFormData = new FormData();
          thumbFormData.append("file", uploadForm.thumbnailFile);

          const thumbRes = await fetch("/api/upload", {
            method: "POST",
            body: thumbFormData,
          });

          if (thumbRes.ok) {
            const thumbData = await thumbRes.json();
            finalThumbnailUrl = thumbData.url;
          }
        }

        const mediaRes = await fetch(`/api/models/${modelId}/media`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "video",
            url: uploadForm.videoUrl.trim(),
            thumbnail: finalThumbnailUrl,
            title: uploadForm.title.trim() || "Exclusive Video",
            alt:
              uploadForm.alt.trim() ||
              `${model?.name || "Model"} exclusive video`,
            keywords: uploadForm.keywords.trim(),
            isExternal: true,
          }),
        });

        if (!mediaRes.ok) throw new Error();

        const mediaData = await mediaRes.json();
        setModel(mediaData.model);
        setUploadDialogOpen(false);
        setUploadForm({
          title: "",
          alt: "",
          keywords: "",
          videoUrl: "",
          thumbnailUrl: "",
          thumbnailFile: null,
          thumbnailPreview: "",
        });
        toast.success("Video redirect added to media set!");
      } catch {
        toast.error("Failed to add video");
      } finally {
        setUploading(false);
      }
    }
  };

  // Avatar & Cover Uploads
  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file (JPG, PNG, WebP)");
      return;
    }
    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Upload failed");
        return;
      }
      const data = await res.json();
      updateField("profileImage", data.url);
      toast.success("Avatar image uploaded successfully!");
    } catch {
      toast.error("Failed to upload avatar image");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file (JPG, PNG, WebP)");
      return;
    }
    setUploadingCover(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Upload failed");
        return;
      }
      const data = await res.json();
      updateField("coverImage", data.url);
      toast.success("Cover banner image uploaded successfully!");
    } catch {
      toast.error("Failed to upload cover image");
    } finally {
      setUploadingCover(false);
    }
  };

  // Delete Media Item
  const handleDeleteMedia = async () => {
    if (!mediaToDelete) return;
    try {
      const res = await fetch(
        `/api/models/${modelId}/media?mediaId=${mediaToDelete._id}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error();
      const data = await res.json();
      setModel(data.model);
      setDeleteMediaDialogOpen(false);
      setMediaToDelete(null);
      toast.success("Media item removed from gallery");
    } catch {
      toast.error("Failed to remove media item");
    }
  };

  // ── Bulk Upload Photo with Links Handler (Direct, No AI) ──
  const handleBulkUploadPhotoLinks = async () => {
    if (!bulkLinksText.trim()) {
      toast.error("Please paste at least one image URL");
      return;
    }

    const rawLines = bulkLinksText.split(/\r?\n/);
    const validUrls: string[] = [];
    for (const line of rawLines) {
      const trimmed = line.trim().replace(/^[,"'<>\s]+|[,"'<>\s]+$/g, "");
      if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
        validUrls.push(trimmed);
      }
    }

    if (validUrls.length === 0) {
      toast.error("No valid http:// or https:// image URLs found");
      return;
    }

    setBulkLinksUploading(true);
    setBulkLinksError("");

    try {
      const existingPhotosCount = (model?.media || []).filter(
        (m: any) => m.type === "photo"
      ).length;

      const items = validUrls.map((url, i) => {
        const photoNum = existingPhotosCount + i + 1;
        const photoTitle = `${model?.name || "Model"} nude photo ${photoNum}`;
        return {
          type: "photo",
          url,
          thumbnail: "",
          title: photoTitle,
          alt: photoTitle,
          keywords: [],
          isExternal: true,
        };
      });

      const res = await fetch(`/api/models/${modelId}/media`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });

      const data = await res.json();
      if (!res.ok || !data.model) {
        throw new Error(data.error || "Failed to add photos from links");
      }

      setModel(data.model);
      toast.success(`Successfully uploaded ${validUrls.length} photo${validUrls.length > 1 ? "s" : ""}!`);
      setBulkLinksDialogOpen(false);
      setBulkLinksText("");
    } catch (err: any) {
      console.error("Bulk links upload error:", err);
      setBulkLinksError(err.message || "Failed to upload photos");
      toast.error(err.message || "Failed to upload photos");
    } finally {
      setBulkLinksUploading(false);
    }
  };

  // ── AI Crawl Import Handlers ──
  const handleCrawlExtract = async () => {
    if (crawlMode === "url" && !crawlUrl.trim()) {
      toast.error("Please enter a URL to crawl");
      return;
    }
    if (crawlMode === "paste" && pastedHtml.trim().length < 100) {
      toast.error("Please paste the full page source HTML (at least 100 characters)");
      return;
    }
    if (crawlMode === "google_social" && pastedHtml.trim().length < 30) {
      toast.error("Please paste the Google / Social page source or image URLs");
      return;
    }
    setCrawling(true);
    setCrawlError("");
    try {
      const payload = {
        ...(crawlMode === "paste" || crawlMode === "google_social"
          ? {
              html: pastedHtml,
              sourceUrl: crawlUrl.trim() || undefined,
              strategy: crawlMode === "google_social" ? "google_social" : "default",
              modelName: model?.name || undefined,
            }
          : { url: crawlUrl.trim(), modelName: model?.name || undefined }),
        mediaType: crawlTargetType,
      };

      const res = await fetch("/api/admin/crawl-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setCrawlError(data.error || "Extraction failed");
        return;
      }
      if (!data.items || data.items.length === 0) {
        setCrawlError(
          crawlTargetType === "photo"
            ? "No images found in the content"
            : "No media items found in the content"
        );
        return;
      }
      setCrawledItems(
        data.items.map((item: any) => ({ ...item, selected: true }))
      );
      setCrawlDialogOpen(false);
      setCrawlPreviewOpen(true);
    } catch {
      setCrawlError("Network error — could not reach the server");
    } finally {
      setCrawling(false);
    }
  };

  const handleToggleCrawledItem = (index: number) => {
    setCrawledItems((prev) =>
      prev.map((item, i) =>
        i === index ? { ...item, selected: !item.selected } : item
      )
    );
  };

  const handleToggleItemType = (index: number) => {
    setCrawledItems((prev) =>
      prev.map((item, i) => {
        if (i !== index) return item;
        const nextType = item.type === "photo" ? "video" : "photo";
        return {
          ...item,
          type: nextType,
          url:
            nextType === "photo" && item.thumbnail ? item.thumbnail : item.url,
          thumbnail:
            nextType === "video" && !item.thumbnail ? item.url : item.thumbnail,
        };
      })
    );
  };

  const handleSelectAllCrawled = (selectAll: boolean) => {
    setCrawledItems((prev) =>
      prev.map((item) => ({ ...item, selected: selectAll }))
    );
  };

  // Upload an individual crawled item's photo/thumbnail to Supabase DB storage
  const handleUploadCrawledItemToDb = async (index: number) => {
    const item = crawledItems[index];
    if (!item) return;

    // URL to download and upload: for video use thumbnail (or url if it's an image), for photo use url
    const targetUrl = item.type === "video" ? (item.thumbnail || item.url) : item.url;
    const fallbackUrl = item.thumbnail && item.thumbnail !== targetUrl ? item.thumbnail : undefined;
    if (!targetUrl || (!targetUrl.startsWith("http://") && !targetUrl.startsWith("https://"))) {
      toast.error("No valid image URL found to download and upload");
      return;
    }

    setUploadingToDbIndices((prev) => [...prev, index]);
    try {
      const res = await fetch("/api/admin/upload-remote-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageUrl: targetUrl,
          fallbackUrl,
          filenameHint: `${model?.name || "model"}-${item.type}-${index + 1}`,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to download and upload image to DB");
        return;
      }

      // Update the item in preview with the permanent Supabase URL
      // For video: update thumbnail and keep video url as external redirect
      // For photo: update url with the Supabase image URL
      setCrawledItems((prev) =>
        prev.map((it, i) => {
          if (i !== index) return it;
          if (it.type === "video") {
            return {
              ...it,
              thumbnail: data.url,
            };
          } else {
            return {
              ...it,
              url: data.url,
            };
          }
        })
      );

      toast.success(
        item.type === "video"
          ? "Video thumbnail downloaded and uploaded to DB!"
          : "Photo downloaded and uploaded to DB!"
      );
    } catch {
      toast.error("Network error while uploading image to DB");
    } finally {
      setUploadingToDbIndices((prev) => prev.filter((i) => i !== index));
    }
  };

  // Upload selected crawled items' photos and thumbnails to DB storage
  const handleUploadAllCrawledToDb = async () => {
    const selectedIndices: number[] = [];
    crawledItems.forEach((item, idx) => {
      if (item.selected) selectedIndices.push(idx);
    });

    if (selectedIndices.length === 0) {
      toast.error("No items selected. Please select at least one item to upload.");
      return;
    }

    setUploadingAllToDb(true);
    setUploadAllProgress({ current: 0, total: selectedIndices.length });
    let successCount = 0;

    for (let step = 0; step < selectedIndices.length; step++) {
      const i = selectedIndices[step];
      const item = crawledItems[i];
      const targetUrl = item.type === "video" ? (item.thumbnail || item.url) : item.url;
      const fallbackUrl = item.thumbnail && item.thumbnail !== targetUrl ? item.thumbnail : undefined;

      // If already on Supabase or no valid URL, skip
      if (
        !targetUrl ||
        targetUrl.includes("supabase.co") ||
        (!targetUrl.startsWith("http://") && !targetUrl.startsWith("https://"))
      ) {
        setUploadAllProgress({ current: step + 1, total: selectedIndices.length });
        continue;
      }

      try {
        const res = await fetch("/api/admin/upload-remote-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageUrl: targetUrl,
            fallbackUrl,
            filenameHint: `${model?.name || "model"}-${item.type}-${i + 1}`,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          setCrawledItems((prev) =>
            prev.map((it, idx) => {
              if (idx !== i) return it;
              if (it.type === "video") {
                return { ...it, thumbnail: data.url };
              } else {
                return { ...it, url: data.url };
              }
            })
          );
          successCount++;
        }
      } catch {
        // continue with next item
      }

      setUploadAllProgress({ current: step + 1, total: selectedIndices.length });
    }

    setUploadingAllToDb(false);
    toast.success(`Uploaded ${successCount} selected photos/thumbnails to your DB storage!`);
  };

  const handleImportCrawled = async () => {
    const selected = crawledItems.filter((item) => item.selected);
    if (selected.length === 0) {
      toast.error("No items selected for import");
      return;
    }
    setImportingCrawled(true);
    setImportProgress(0);
    let successCount = 0;
    let lastModel = model;

    for (let i = 0; i < selected.length; i++) {
      const item = selected[i];
      try {
        const res = await fetch(`/api/models/${modelId}/media`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: item.type,
            url: item.url,
            thumbnail: item.thumbnail || "",
            title: item.title || "",
            alt: item.seoTitle || item.title || "",
            keywords: item.keywords || "",
            isExternal: true,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          lastModel = data.model;
          successCount++;
        }
      } catch {
        // skip failed items silently
      }
      setImportProgress(Math.round(((i + 1) / selected.length) * 100));
    }

    if (lastModel) setModel(lastModel);
    setCrawlPreviewOpen(false);
    setCrawledItems([]);
    setCrawlUrl("");
    toast.success(
      `Imported ${successCount} of ${selected.length} media items`
    );
    setImportingCrawled(false);
    setImportProgress(0);
  };

  if (loading) {
    return (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
        <Skeleton variant="rounded" width={240} height={40} sx={{ borderRadius: 1, bgcolor: isDark ? "rgba(255, 255, 255, 0.06)" : undefined }} />
        <Skeleton variant="rounded" width="100%" height={400} sx={{ borderRadius: 1.5, bgcolor: isDark ? "rgba(255, 255, 255, 0.06)" : undefined }} />
      </Box>
    );
  }

  if (!model) return null;

  return (
    <Box className="admin-model-editor" sx={{ display: "flex", flexDirection: "column", gap: 3, pb: 4 }}>
      {/* Top Header Bar - Exact Match to /admin */}
      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          alignItems: { xs: "flex-start", sm: "center" },
          justifyContent: "space-between",
          gap: 2,
          pb: 1,
          borderBottom: `1px solid ${cardBorder}`,
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <Tooltip title="Back to Models Directory">
            <IconButton
              size="small"
              onClick={() => router.push("/admin/models")}
              sx={{
                bgcolor: cardBg,
                border: `1px solid ${cardBorder}`,
                borderRadius: 1,
                color: textSecondary,
                p: 0.75,
                "&:hover": { bgcolor: isDark ? "rgba(255, 255, 255, 0.08)" : "#f1f5f9", color: textPrimary },
              }}
            >
              <ArrowBackIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>

          <Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
              <Typography
                variant="h5"
                sx={{
                  fontWeight: 700,
                  color: textPrimary,
                  letterSpacing: "-0.01em",
                  fontSize: { xs: "1.3rem", sm: "1.5rem" },
                }}
              >
                {model.name}
              </Typography>
              <Chip
                label={model.status === "published" ? "Published" : "Draft"}
                size="small"
                sx={{
                  height: 20,
                  fontSize: "0.68rem",
                  fontWeight: 600,
                  borderRadius: 1,
                  ...(model.status === "published"
                    ? isDark
                      ? {
                          bgcolor: "rgba(16, 185, 129, 0.15)",
                          color: "#34d399",
                          border: "1px solid rgba(16, 185, 129, 0.3)",
                        }
                      : {
                          bgcolor: "#ecfdf5",
                          color: "#059669",
                          border: "1px solid #a7f3d0",
                        }
                    : isDark
                      ? {
                          bgcolor: "rgba(255, 255, 255, 0.06)",
                          color: "#94a3b8",
                          border: "1px solid rgba(255, 255, 255, 0.1)",
                        }
                      : {
                          bgcolor: "#f1f5f9",
                          color: "#64748b",
                          border: "1px solid #e2e8f0",
                        }),
                }}
              />
            </Box>
            <Typography
              variant="caption"
              sx={{
                fontFamily: "monospace",
                color: textSecondary,
                fontSize: "0.75rem",
                display: "block",
                mt: 0.25,
              }}
            >
              Live Route: /model/{model.slug}
            </Typography>
          </Box>
        </Box>

        <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
          {/* Theme Toggle Button */}
          <Tooltip title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}>
            <IconButton
              size="small"
              onClick={toggleMode}
              sx={{
                bgcolor: isDark ? "rgba(255, 255, 255, 0.06)" : "#ffffff",
                border: `1px solid ${cardBorder}`,
                borderRadius: 1,
                color: isDark ? "#f43f5e" : "#64748b",
                p: 0.75,
                "&:hover": {
                  bgcolor: isDark ? "rgba(255, 255, 255, 0.1)" : "#f1f5f9",
                },
              }}
            >
              {isDark ? <LightModeIcon sx={{ fontSize: 18 }} /> : <DarkModeIcon sx={{ fontSize: 18 }} />}
            </IconButton>
          </Tooltip>

          <Button
            variant="outlined"
            size="small"
            component={Link}
            href={`/model/${model.slug}`}
            target="_blank"
            startIcon={<OpenInNewIcon sx={{ fontSize: 16 }} />}
            sx={{
              borderRadius: 1,
              borderColor: cardBorder,
              color: textLabel,
              bgcolor: isDark ? "rgba(255, 255, 255, 0.04)" : "transparent",
              fontSize: "0.8125rem",
              fontWeight: 600,
              textTransform: "none",
              px: 1.75,
              py: 0.75,
              "&:hover": {
                borderColor: isDark ? "rgba(255, 255, 255, 0.25)" : "#cbd5e1",
                bgcolor: isDark ? "rgba(255, 255, 255, 0.08)" : "#f8fafc",
              },
            }}
          >
            Preview Page
          </Button>

          <Button
            variant="contained"
            size="small"
            onClick={handleSave}
            disabled={saving}
            startIcon={
              saving ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                <SaveIcon sx={{ fontSize: 16 }} />
              )
            }
            sx={{
              bgcolor: isDark ? "#f43f5e" : "#0f172a",
              color: "#ffffff",
              borderRadius: 1,
              textTransform: "none",
              fontWeight: 600,
              fontSize: "0.8125rem",
              px: 2,
              py: 0.75,
              boxShadow: "none",
              "&:hover": { bgcolor: isDark ? "#e11d48" : "#1e293b", boxShadow: "none" },
            }}
          >
            {saving ? "Saving Changes..." : "Save Changes"}
          </Button>
        </Box>
      </Box>

      {/* Tabs Navigation Bar */}
      <Box
        sx={{
          bgcolor: cardBg,
          border: `1px solid ${cardBorder}`,
          borderRadius: 1.5,
          p: 0.5,
        }}
      >
        <Tabs
          value={activeTab}
          onChange={(_, val) => handleTabChange(val)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            minHeight: 40,
            "& .MuiTabs-indicator": {
              display: "none",
            },
            "& .MuiTab-root": {
              textTransform: "none",
              fontWeight: 600,
              fontSize: "0.8125rem",
              minHeight: 36,
              py: 0.75,
              px: 1.75,
              borderRadius: 1,
              color: textSecondary,
              mr: 0.5,
              transition: "all 0.15s ease",
              "&.Mui-selected": {
                bgcolor: isDark ? "#f43f5e" : "#0f172a",
                color: "#ffffff",
              },
            },
          }}
        >
          {isAdmin && (
            <Tab
              value="general"
              label="General Info"
              icon={<ArticleIcon sx={{ fontSize: 16 }} />}
              iconPosition="start"
            />
          )}
          {isAdmin && (
            <Tab
              value="seo"
              label="Main SEO & Tags"
              icon={<GlobeIcon sx={{ fontSize: 16 }} />}
              iconPosition="start"
            />
          )}
          {isAdmin && (
            <Tab
              value="photos-seo"
              label="Photos Page SEO"
              icon={<CameraIcon sx={{ fontSize: 16 }} />}
              iconPosition="start"
            />
          )}
          {isAdmin && (
            <Tab
              value="videos-seo"
              label="Videos Page SEO"
              icon={<MovieIcon sx={{ fontSize: 16 }} />}
              iconPosition="start"
            />
          )}
          <Tab
            value="media"
            label={`Media Sets (${model.media?.length || 0})`}
            icon={<PhotoLibraryIcon sx={{ fontSize: 16 }} />}
            iconPosition="start"
          />
        </Tabs>
      </Box>

      {/* ======================================================== */}
      {/* 1. GENERAL INFORMATION TAB */}
      {/* ======================================================== */}
      {activeTab === "general" && isAdmin && (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", lg: "2fr 1fr" },
            gap: 2.5,
          }}
        >
          {/* Left Column: Profile Details */}
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
            <Card
              elevation={0}
              sx={{
                border: `1px solid ${cardBorder}`,
                borderRadius: 1.5,
                bgcolor: cardBg,
              }}
            >
              <CardHeader
                title={
                  <Typography sx={{ fontWeight: 700, fontSize: "0.95rem", color: textPrimary }}>
                    Profile Details
                  </Typography>
                }
                subheader={
                  <Typography sx={{ fontSize: "0.75rem", color: textSecondary }}>
                    Core model metadata rendered at /model/{model.slug}
                  </Typography>
                }
                sx={{ borderBottom: `1px solid ${dividerBorder}`, py: 1.75, px: 2.5 }}
              />
              <CardContent sx={{ p: 2.5, display: "flex", flexDirection: "column", gap: 2 }}>
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
                  <Box>
                    <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
                      Display Name *
                    </Typography>
                    <TextField
                      fullWidth
                      size="small"
                      value={model.name}
                      onChange={(e) => updateField("name", e.target.value)}
                      slotProps={{
                        input: {
                          sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem" },
                        },
                      }}
                    />
                  </Box>

                  <Box>
                    <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
                      Route Slug *
                    </Typography>
                    <TextField
                      fullWidth
                      size="small"
                      value={model.slug}
                      onChange={(e) => updateField("slug", e.target.value)}
                      slotProps={{
                        input: {
                          sx: {
                            borderRadius: 1,
                            bgcolor: subcardBg,
                            color: textPrimary,
                            fontSize: "0.875rem",
                            fontFamily: "monospace",
                          },
                        },
                      }}
                    />
                  </Box>
                </Box>

                <Box>
                  <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
                    Biography &amp; Career Summary
                  </Typography>
                  <TextField
                    fullWidth
                    multiline
                    rows={4}
                    value={model.bio}
                    onChange={(e) => updateField("bio", e.target.value)}
                    placeholder="Write a rich biographical overview of the creator..."
                    slotProps={{
                      input: {
                        sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem" },
                      },
                    }}
                  />
                </Box>

                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
                  <Box>
                    <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
                      Category / Niche
                    </Typography>
                    <TextField
                      fullWidth
                      size="small"
                      value={model.category}
                      onChange={(e) => updateField("category", e.target.value)}
                      placeholder="e.g. Glamour, Fashion, Lifestyle"
                      slotProps={{
                        input: {
                          sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem" },
                        },
                      }}
                    />
                  </Box>

                  <Box>
                    <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
                      Country / Origin
                    </Typography>
                    <TextField
                      fullWidth
                      size="small"
                      value={model.country || ""}
                      onChange={(e) => updateField("country", e.target.value)}
                      placeholder="e.g. India, United States"
                      slotProps={{
                        input: {
                          sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem" },
                        },
                      }}
                    />
                  </Box>
                </Box>

                {/* Profile Tags */}
                <Box>
                  <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
                    Profile Tags
                  </Typography>
                  <Box sx={{ display: "flex", gap: 1 }}>
                    <TextField
                      fullWidth
                      size="small"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddTag())}
                      placeholder="Add tag and press Enter"
                      slotProps={{
                        input: {
                          sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem" },
                        },
                      }}
                    />
                    <Button
                      variant="outlined"
                      onClick={handleAddTag}
                      sx={{
                        borderRadius: 1,
                        borderColor: cardBorder,
                        color: textLabel,
                        textTransform: "none",
                        fontWeight: 600,
                        px: 2,
                        "&:hover": { borderColor: isDark ? "rgba(255, 255, 255, 0.2)" : "#cbd5e1", bgcolor: subcardBg },
                      }}
                    >
                      Add
                    </Button>
                  </Box>

                  {model.tags && model.tags.length > 0 && (
                    <Box
                      className="admin-well"
                      sx={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 0.75,
                        mt: 1.5,
                        p: 1.25,
                        borderRadius: 1,
                        bgcolor: subcardBg,
                        border: `1px solid ${cardBorder}`,
                      }}
                    >
                      {model.tags.map((tag) => (
                        <Chip
                          key={tag}
                          label={tag}
                          size="small"
                          onDelete={() => handleRemoveTag(tag)}
                          sx={{
                            borderRadius: 1,
                            bgcolor: isDark ? "rgba(255, 255, 255, 0.06)" : "#ffffff",
                            border: `1px solid ${cardBorder}`,
                            fontWeight: 600,
                            fontSize: "0.75rem",
                            color: textLabel,
                          }}
                        />
                      ))}
                    </Box>
                  )}
                </Box>
              </CardContent>
            </Card>
          </Box>

          {/* Right Column: Imagery & Controls */}
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
            {/* Imagery Card */}
            <Card
              elevation={0}
              sx={{
                border: `1px solid ${cardBorder}`,
                borderRadius: 1.5,
                bgcolor: cardBg,
              }}
            >
              <CardHeader
                title={
                  <Typography sx={{ fontWeight: 700, fontSize: "0.95rem", color: textPrimary }}>
                    Imagery Assets
                  </Typography>
                }
                sx={{ borderBottom: `1px solid ${dividerBorder}`, py: 1.75, px: 2.5 }}
              />
              <CardContent sx={{ p: 2.5, display: "flex", flexDirection: "column", gap: 2 }}>
                {/* Profile Avatar */}
                <Box>
                  <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
                    Avatar Photo
                  </Typography>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                    <Avatar
                      src={model.profileImage || undefined}
                      variant="rounded"
                      sx={{
                        width: 54,
                        height: 54,
                        borderRadius: 1,
                        bgcolor: subcardBg,
                        color: textPrimary,
                        fontWeight: 700,
                        fontSize: "1.1rem",
                        border: `1px solid ${cardBorder}`,
                      }}
                    >
                      {model.name.charAt(0)}
                    </Avatar>
                    <Box sx={{ flex: 1, display: "flex", flexDirection: "column", gap: 0.5 }}>
                      <label style={{ cursor: "pointer" }}>
                        <Button
                          variant="outlined"
                          size="small"
                          component="span"
                          disabled={uploadingAvatar}
                          startIcon={<CloudUploadIcon sx={{ fontSize: 16 }} />}
                          sx={{
                            borderRadius: 1,
                            borderColor: cardBorder,
                            color: textLabel,
                            fontSize: "0.75rem",
                            textTransform: "none",
                            fontWeight: 600,
                            "&:hover": { borderColor: isDark ? "rgba(255, 255, 255, 0.2)" : "#cbd5e1", bgcolor: subcardBg },
                          }}
                        >
                          {uploadingAvatar ? "Uploading..." : "Upload Avatar"}
                        </Button>
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: "none" }}
                          onChange={handleAvatarUpload}
                        />
                      </label>
                      <TextField
                        size="small"
                        placeholder="or paste image URL"
                        value={model.profileImage || ""}
                        onChange={(e) => updateField("profileImage", e.target.value)}
                        slotProps={{
                          input: {
                            sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.75rem" },
                          },
                        }}
                      />
                    </Box>
                  </Box>
                </Box>

                <Divider sx={{ borderColor: dividerBorder }} />

                {/* Cover Banner */}
                <Box>
                  <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
                    Cover Banner
                  </Typography>
                  {model.coverImage && (
                    <Box
                      component="img"
                      src={model.coverImage}
                      alt="Cover preview"
                      sx={{
                        width: "100%",
                        height: 90,
                        objectFit: "cover",
                        borderRadius: 1,
                        border: `1px solid ${cardBorder}`,
                        mb: 1,
                      }}
                    />
                  )}
                  <Box sx={{ display: "flex", gap: 1 }}>
                    <TextField
                      fullWidth
                      size="small"
                      placeholder="Cover image URL"
                      value={model.coverImage || ""}
                      onChange={(e) => updateField("coverImage", e.target.value)}
                      slotProps={{
                        input: {
                          sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.75rem" },
                        },
                      }}
                    />
                    <label style={{ cursor: "pointer" }}>
                      <Button
                        variant="outlined"
                        size="small"
                        component="span"
                        disabled={uploadingCover}
                        startIcon={<CloudUploadIcon sx={{ fontSize: 16 }} />}
                        sx={{
                          borderRadius: 1,
                          borderColor: cardBorder,
                          color: textLabel,
                          fontSize: "0.75rem",
                          textTransform: "none",
                          fontWeight: 600,
                          whiteSpace: "nowrap",
                          "&:hover": { borderColor: isDark ? "rgba(255, 255, 255, 0.2)" : "#cbd5e1", bgcolor: subcardBg },
                        }}
                      >
                        {uploadingCover ? "..." : "Upload"}
                      </Button>
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: "none" }}
                        onChange={handleCoverUpload}
                      />
                    </label>
                  </Box>
                </Box>
              </CardContent>
            </Card>

            {/* Publishing Controls Card */}
            <Card
              elevation={0}
              sx={{
                border: `1px solid ${cardBorder}`,
                borderRadius: 1.5,
                bgcolor: cardBg,
              }}
            >
              <CardHeader
                title={
                  <Typography sx={{ fontWeight: 700, fontSize: "0.95rem", color: textPrimary }}>
                    Publication Controls
                  </Typography>
                }
                sx={{ borderBottom: `1px solid ${dividerBorder}`, py: 1.75, px: 2.5 }}
              />
              <CardContent sx={{ p: 2.5, display: "flex", flexDirection: "column", gap: 2 }}>
                <Box>
                  <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
                    Status
                  </Typography>
                  <FormControl fullWidth size="small">
                    <Select
                      value={model.status}
                      onChange={(e) => updateField("status", e.target.value)}
                      sx={{
                        borderRadius: 1,
                        bgcolor: subcardBg,
                        color: textPrimary,
                        fontSize: "0.8125rem",
                        fontWeight: 600,
                        "& .MuiOutlinedInput-notchedOutline": {
                          borderColor: cardBorder,
                        },
                      }}
                    >
                      <MenuItem value="published">Published (Live for Public)</MenuItem>
                      <MenuItem value="draft">Draft (Admin Only)</MenuItem>
                    </Select>
                  </FormControl>
                </Box>

                <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <Box>
                    <Typography sx={{ fontSize: "0.8125rem", fontWeight: 600, color: textPrimary }}>
                      Reviewed Model
                    </Typography>
                    <Typography sx={{ fontSize: "0.7rem", color: textSecondary }}>
                      Mark verification checklist complete
                    </Typography>
                  </Box>
                  <Switch
                    size="small"
                    checked={!!model.reviewed}
                    onChange={(e) => updateField("reviewed", e.target.checked)}
                  />
                </Box>

                <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <Box>
                    <Typography sx={{ fontSize: "0.8125rem", fontWeight: 600, color: textPrimary }}>
                      Featured Creator
                    </Typography>
                    <Typography sx={{ fontSize: "0.7rem", color: textSecondary }}>
                      Promote on home feeds &amp; top banners
                    </Typography>
                  </Box>
                  <Switch
                    size="small"
                    checked={!!model.featured}
                    onChange={(e) => updateField("featured", e.target.checked)}
                  />
                </Box>

                <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <Box>
                    <Typography sx={{ fontSize: "0.8125rem", fontWeight: 600, color: textPrimary }}>
                      Cornerstone Content
                    </Typography>
                    <Typography sx={{ fontSize: "0.7rem", color: textSecondary }}>
                      Primary domain authority pillar
                    </Typography>
                  </Box>
                  <Switch
                    size="small"
                    checked={!!model.cornerstone}
                    onChange={(e) => updateField("cornerstone", e.target.checked)}
                  />
                </Box>
              </CardContent>
            </Card>
          </Box>
        </Box>
      )}

      {/* ======================================================== */}
      {/* 2. MAIN SEO & TAGS TAB */}
      {/* ======================================================== */}
      {activeTab === "seo" && isAdmin && (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", lg: "2fr 1fr" },
            gap: 2.5,
          }}
        >
          {/* Left Column: Search Optimization */}
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
            <Card
              elevation={0}
              sx={{
                border: `1px solid ${cardBorder}`,
                borderRadius: 1.5,
                bgcolor: cardBg,
              }}
            >
              <CardHeader
                title={
                  <Typography sx={{ fontWeight: 700, fontSize: "0.95rem", color: textPrimary }}>
                    Search Engine Optimization (SEO)
                  </Typography>
                }
                subheader={
                  <Typography sx={{ fontSize: "0.75rem", color: textSecondary }}>
                    Configure organic search indexing snippet, keyphrases, and crawler directives
                  </Typography>
                }
                sx={{ borderBottom: `1px solid ${dividerBorder}`, py: 1.75, px: 2.5 }}
              />
              <CardContent sx={{ p: 2.5, display: "flex", flexDirection: "column", gap: 2 }}>
                {/* Focus Keyphrase */}
                <Box>
                  <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
                    Focus Keyphrase
                  </Typography>
                  <TextField
                    fullWidth
                    size="small"
                    value={model.focusKeyphrase || ""}
                    onChange={(e) => updateField("focusKeyphrase", e.target.value)}
                    placeholder="e.g. Aditi Mistry photos videos"
                    slotProps={{
                      input: {
                        sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem" },
                      },
                    }}
                  />
                </Box>

                {/* Meta Title */}
                <Box>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 0.75 }}>
                    <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel }}>
                      Meta Title (Google Snippet)
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: "0.6875rem",
                        fontWeight: 700,
                        color:
                          model.metaTitle.length === 0
                            ? textSecondary
                            : model.metaTitle.length <= 60
                            ? "#059669"
                            : "#dc2626",
                      }}
                    >
                      {model.metaTitle.length}/60{" "}
                      {model.metaTitle.length > 60
                        ? "(Too long!)"
                        : model.metaTitle.length >= 25
                        ? "(Optimal)"
                        : ""}
                    </Typography>
                  </Box>
                  <TextField
                    fullWidth
                    size="small"
                    value={model.metaTitle || ""}
                    onChange={(e) => updateField("metaTitle", e.target.value)}
                    placeholder="Title tag for search engines (max 60 chars)"
                    helperText='Max 60 chars. Do NOT append "| VIXN" (added automatically).'
                    slotProps={{
                      htmlInput: { maxLength: 60 },
                      input: {
                        sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem" },
                      },
                      formHelperText: { sx: { fontSize: "0.6875rem", color: textSecondary } },
                    }}
                  />
                </Box>

                {/* Meta Description */}
                <Box>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 0.75 }}>
                    <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel }}>
                      Meta Description (Search Snippet)
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: "0.6875rem",
                        fontWeight: 700,
                        color:
                          model.metaDescription.length === 0
                            ? textSecondary
                            : model.metaDescription.length < 50
                            ? "#d97706"
                            : model.metaDescription.length <= 155
                            ? "#059669"
                            : "#dc2626",
                      }}
                    >
                      {model.metaDescription.length}/155{" "}
                      {model.metaDescription.length > 155
                        ? "(Too long!)"
                        : model.metaDescription.length >= 120
                        ? "(Optimal: 120-155)"
                        : model.metaDescription.length >= 50
                        ? "(Good)"
                        : ""}
                    </Typography>
                  </Box>
                  <TextField
                    fullWidth
                    multiline
                    rows={3}
                    value={model.metaDescription || ""}
                    onChange={(e) => updateField("metaDescription", e.target.value)}
                    placeholder="Search snippet description (strict limit: 50–155 characters)"
                    helperText="Strict limit: 155 characters. Avoid stuffing comma lists; write natural sentences."
                    slotProps={{
                      htmlInput: { maxLength: 155 },
                      input: {
                        sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem" },
                      },
                      formHelperText: { sx: { fontSize: "0.6875rem", color: textSecondary } },
                    }}
                  />
                </Box>

                {/* Meta Keywords */}
                <Box>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 0.75 }}>
                    <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel }}>
                      Meta Keywords
                    </Typography>
                    <Typography sx={{ fontSize: "0.6875rem", color: textSecondary }}>
                      {model.metaKeywords?.length || 0} keywords
                    </Typography>
                  </Box>
                  <Box sx={{ display: "flex", gap: 1 }}>
                    <TextField
                      fullWidth
                      size="small"
                      value={keywordInput}
                      onChange={(e) => setKeywordInput(e.target.value)}
                      onKeyDown={(e) =>
                        e.key === "Enter" && (e.preventDefault(), handleAddKeyword())
                      }
                      placeholder="Add keyword and press Enter"
                      slotProps={{
                        input: {
                          sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem" },
                        },
                      }}
                    />
                    <Button
                      variant="outlined"
                      onClick={handleAddKeyword}
                      sx={{
                        borderRadius: 1,
                        borderColor: cardBorder,
                        color: textLabel,
                        textTransform: "none",
                        fontWeight: 600,
                        px: 2,
                        "&:hover": { borderColor: isDark ? "rgba(255, 255, 255, 0.2)" : "#cbd5e1", bgcolor: subcardBg },
                      }}
                    >
                      Add
                    </Button>
                    <Button
                      variant="outlined"
                      onClick={() => {
                        setBulkKeywordsTarget("main");
                        setBulkKeywordsText("");
                        setBulkKeywordsOpen(true);
                      }}
                      startIcon={<PlaylistAddIcon sx={{ fontSize: 16 }} />}
                      sx={{
                        borderRadius: 1,
                        borderColor: cardBorder,
                        color: textLabel,
                        textTransform: "none",
                        fontWeight: 600,
                        px: 2,
                        whiteSpace: "nowrap",
                        "&:hover": { borderColor: isDark ? "rgba(255, 255, 255, 0.2)" : "#cbd5e1", bgcolor: subcardBg },
                      }}
                    >
                      Bulk
                    </Button>
                  </Box>

                  {model.metaKeywords && model.metaKeywords.length > 0 && (
                    <Box
                      className="admin-well"
                      sx={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 0.75,
                        mt: 1.5,
                        maxHeight: 160,
                        overflowY: "auto",
                        p: 1.25,
                        borderRadius: 1,
                        bgcolor: subcardBg,
                        border: `1px solid ${cardBorder}`,
                      }}
                    >
                      {model.metaKeywords.map((kw) => (
                        <Chip
                          key={kw}
                          label={kw}
                          size="small"
                          onDelete={() => handleRemoveKeyword(kw)}
                          sx={{
                            borderRadius: 1,
                            bgcolor: isDark ? "rgba(255, 255, 255, 0.06)" : "#ffffff",
                            border: `1px solid ${cardBorder}`,
                            fontWeight: 600,
                            fontSize: "0.75rem",
                            color: textLabel,
                          }}
                        />
                      ))}
                    </Box>
                  )}
                </Box>

                {/* Canonical & Robots */}
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
                  <Box>
                    <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
                      Canonical URL Override
                    </Typography>
                    <TextField
                      fullWidth
                      size="small"
                      value={model.canonicalUrl || ""}
                      onChange={(e) => updateField("canonicalUrl", e.target.value)}
                      placeholder={`Leave empty (auto: https://vixn.fun/model/${model.slug})`}
                      error={Boolean(model.canonicalUrl && !/^https?:\/\/(www\.)?vixn\.fun(\/|$)/i.test(model.canonicalUrl.trim()))}
                      helperText={
                        model.canonicalUrl && !/^https?:\/\/(www\.)?vixn\.fun(\/|$)/i.test(model.canonicalUrl.trim())
                          ? "External URLs are ignored and removed on save — the page always canonicalises to vixn.fun."
                          : "Optional. Only vixn.fun URLs are accepted; leave empty in almost all cases."
                      }
                      slotProps={{
                        input: {
                          sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem" },
                        },
                      }}
                    />
                  </Box>

                  <Box>
                    <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
                      Robots Directive
                    </Typography>
                    <FormControl fullWidth size="small">
                      <Select
                        value={model.robotsDirective || "index, follow"}
                        onChange={(e) => updateField("robotsDirective", e.target.value)}
                        sx={{
                          borderRadius: 1,
                          bgcolor: subcardBg,
                          color: textPrimary,
                          fontSize: "0.8125rem",
                          "& .MuiOutlinedInput-notchedOutline": {
                            borderColor: cardBorder,
                          },
                        }}
                      >
                        <MenuItem value="index, follow">Index, Follow (Recommended)</MenuItem>
                        <MenuItem value="noindex, follow">No Index, Follow</MenuItem>
                        <MenuItem value="index, nofollow">Index, No Follow</MenuItem>
                        <MenuItem value="noindex, nofollow">No Index, No Follow</MenuItem>
                      </Select>
                    </FormControl>
                  </Box>
                </Box>
              </CardContent>
            </Card>

            {/* Social Media OpenGraph Card */}
            <Card
              elevation={0}
              sx={{
                border: `1px solid ${cardBorder}`,
                borderRadius: 1.5,
                bgcolor: cardBg,
              }}
            >
              <CardHeader
                title={
                  <Typography sx={{ fontWeight: 700, fontSize: "0.95rem", color: textPrimary }}>
                    Social Sharing Cards (OpenGraph &amp; Twitter)
                  </Typography>
                }
                sx={{ borderBottom: `1px solid ${dividerBorder}`, py: 1.75, px: 2.5 }}
              />
              <CardContent sx={{ p: 2.5, display: "flex", flexDirection: "column", gap: 2 }}>
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
                  <Box>
                    <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
                      OG Title
                    </Typography>
                    <TextField
                      fullWidth
                      size="small"
                      value={model.ogTitle || ""}
                      onChange={(e) => updateField("ogTitle", e.target.value)}
                      placeholder="OpenGraph social title"
                      slotProps={{
                        input: {
                          sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem" },
                        },
                      }}
                    />
                  </Box>

                  <Box>
                    <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
                      OG Image URL (1200x630)
                    </Typography>
                    <TextField
                      fullWidth
                      size="small"
                      value={model.ogImage || ""}
                      onChange={(e) => updateField("ogImage", e.target.value)}
                      placeholder="https://.../og-preview.jpg"
                      slotProps={{
                        input: {
                          sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem" },
                        },
                      }}
                    />
                  </Box>
                </Box>

                <Box>
                  <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
                    OG Description
                  </Typography>
                  <TextField
                    fullWidth
                    multiline
                    rows={2}
                    value={model.ogDescription || ""}
                    onChange={(e) => updateField("ogDescription", e.target.value)}
                    placeholder="Social snippet description..."
                    slotProps={{
                      input: {
                        sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem" },
                      },
                    }}
                  />
                </Box>
              </CardContent>
            </Card>

            {/* Editorial / About Content Card */}
            <Card
              elevation={0}
              sx={{
                border: `1px solid ${cardBorder}`,
                borderRadius: 1.5,
                bgcolor: cardBg,
              }}
            >
              <CardHeader
                title={
                  <Typography sx={{ fontWeight: 700, fontSize: "0.95rem", color: textPrimary }}>
                    Editorial Article &amp; About Story
                  </Typography>
                }
                subheader={
                  <Typography sx={{ fontSize: "0.75rem", color: textSecondary }}>
                    In-depth editorial biography for long-tail SEO ranking and indexing authority
                  </Typography>
                }
                sx={{ borderBottom: `1px solid ${dividerBorder}`, py: 1.75, px: 2.5 }}
              />
              <CardContent sx={{ p: 2.5 }}>
                <TextField
                  fullWidth
                  multiline
                  rows={6}
                  value={model.aboutContent || ""}
                  onChange={(e) => updateField("aboutContent", e.target.value)}
                  placeholder="Write a long-form article covering career biography, photoshoot highlights, media background..."
                  slotProps={{
                    input: {
                      sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem", lineHeight: 1.6 },
                    },
                  }}
                />
              </CardContent>
            </Card>
          </Box>

          {/* Right Column: SERP Preview & Checklist */}
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
            {/* SERP Preview */}
            <Card
              elevation={0}
              sx={{
                border: `1px solid ${cardBorder}`,
                borderRadius: 1.5,
                bgcolor: cardBg,
                position: "sticky",
                top: 20,
              }}
            >
              <CardHeader
                title={
                  <Typography sx={{ fontWeight: 700, fontSize: "0.75rem", textTransform: "uppercase", color: textSecondary, letterSpacing: "0.05em" }}>
                    Google SERP Preview
                  </Typography>
                }
                sx={{ borderBottom: `1px solid ${dividerBorder}`, py: 1.5, px: 2 }}
              />
              <CardContent sx={{ p: 2, display: "flex", flexDirection: "column", gap: 1.5 }}>
                <Box
                  className="admin-serp-preview"
                  sx={{
                    p: 2,
                    borderRadius: 1,
                    border: `1px solid ${cardBorder}`,
                    bgcolor: isDark ? "#090d16" : "#f8fafc",
                    display: "flex",
                    flexDirection: "column",
                    gap: 0.5,
                  }}
                >
                  <Typography
                    className="admin-serp-title"
                    sx={{
                      fontSize: "0.875rem",
                      fontWeight: 600,
                      color: isDark ? "#8ab4f8" : "#1a0dab",
                      lineHeight: 1.3,
                      textOverflow: "ellipsis",
                      overflow: "hidden",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {model.metaTitle
                      ? `${model.metaTitle.replace(/\s*(?:[|\-–—:]|\bon\b)\s*VIXN/gi, "").trim()} | VIXN`
                      : `${model.name} - Photos & Videos | VIXN`}
                  </Typography>
                  <Typography
                    className="admin-serp-url"
                    sx={{
                      fontSize: "0.6875rem",
                      fontFamily: "monospace",
                      color: isDark ? "#81c995" : "#006621",
                      textOverflow: "ellipsis",
                      overflow: "hidden",
                      whiteSpace: "nowrap",
                    }}
                  >
                    https://vixn.fun/model/{model.slug}
                  </Typography>
                  <Typography
                    className="admin-serp-desc"
                    sx={{
                      fontSize: "0.75rem",
                      color: isDark ? "#cbd5e1" : "#4d5156",
                      display: "-webkit-box",
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                      lineHeight: 1.4,
                    }}
                  >
                    {model.metaDescription ||
                      `Explore ${model.name}'s exclusive photo gallery and video collection on VIXN.`}
                  </Typography>
                </Box>

                {/* SEO Checklist */}
                <Box sx={{ display: "flex", flexDirection: "column", gap: 1, pt: 1 }}>
                  <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel }}>
                    SEO Checklist
                  </Typography>
                  {[
                    { label: "Meta title within 60 chars", ok: model.metaTitle.length > 0 && model.metaTitle.length <= 60 },
                    { label: "Description optimal (50–155 chars)", ok: model.metaDescription.length >= 50 && model.metaDescription.length <= 155 },
                    { label: "Focus keyphrase specified", ok: Boolean(model.focusKeyphrase?.length) },
                    { label: "Avatar image uploaded", ok: Boolean(model.profileImage?.length) },
                    { label: "Has media items in gallery", ok: Boolean(model.media?.length) },
                  ].map((item) => (
                    <Box key={item.label} sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      <Box
                        sx={{
                          width: 8,
                          height: 8,
                          borderRadius: "50%",
                          bgcolor: item.ok ? "#10b981" : (isDark ? "rgba(255, 255, 255, 0.2)" : "#cbd5e1"),
                        }}
                      />
                      <Typography
                        sx={{
                          fontSize: "0.75rem",
                          fontWeight: item.ok ? 600 : 400,
                          color: item.ok ? textPrimary : textSecondary,
                        }}
                      >
                        {item.label}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              </CardContent>
            </Card>
          </Box>
        </Box>
      )}

      {/* ======================================================== */}
      {/* 3. PHOTOS PAGE SEO TAB */}
      {/* ======================================================== */}
      {activeTab === "photos-seo" && isAdmin && (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", lg: "2fr 1fr" },
            gap: 2.5,
          }}
        >
          {/* Left Column */}
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
            <Card
              elevation={0}
              sx={{
                border: `1px solid ${cardBorder}`,
                borderRadius: 1.5,
                bgcolor: cardBg,
              }}
            >
              <CardHeader
                title={
                  <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <Typography sx={{ fontWeight: 700, fontSize: "0.95rem", color: textPrimary }}>
                      Dedicated Photos Page SEO &amp; Copy
                    </Typography>
                    <Chip
                      label={`/model/${model.slug}/photos`}
                      size="small"
                      sx={{
                        fontFamily: "monospace",
                        fontSize: "0.7rem",
                        borderRadius: 1,
                        bgcolor: subcardBg,
                        color: textSecondary,
                        border: `1px solid ${cardBorder}`,
                      }}
                    />
                  </Box>
                }
                subheader={
                  <Typography sx={{ fontSize: "0.75rem", color: textSecondary, mt: 0.25 }}>
                    Target &quot;{model.name} photos&quot;, &quot;{model.name} photoshoot pics&quot;, and gallery queries
                  </Typography>
                }
                sx={{ borderBottom: `1px solid ${dividerBorder}`, py: 1.75, px: 2.5 }}
              />
              <CardContent sx={{ p: 2.5, display: "flex", flexDirection: "column", gap: 2 }}>
                {/* Custom Page Heading (H1) */}
                <Box>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 0.75 }}>
                    <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel }}>
                      Custom Page Heading (H1)
                    </Typography>
                    <Typography sx={{ fontSize: "0.6875rem", color: textSecondary }}>
                      {(model.photosSeo?.heading || "").length}/80
                    </Typography>
                  </Box>
                  <TextField
                    fullWidth
                    size="small"
                    value={model.photosSeo?.heading || ""}
                    onChange={(e) => updatePhotosSeo("heading", e.target.value)}
                    placeholder={`e.g. ${model.name} HD Photos, Exclusive Picture Galleries`}
                    helperText={`Defaults dynamically to "${model.name} Photo Sets & HD Gallery" if left blank.`}
                    slotProps={{
                      htmlInput: { maxLength: 80 },
                      input: {
                        sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem" },
                      },
                      formHelperText: { sx: { fontSize: "0.6875rem", color: textSecondary } },
                    }}
                  />
                </Box>

                {/* Photos Page Meta Title */}
                <Box>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 0.75 }}>
                    <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel }}>
                      Photos Meta Title
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: "0.6875rem",
                        fontWeight: 700,
                        color:
                          (model.photosSeo?.metaTitle || "").length === 0
                            ? textSecondary
                            : (model.photosSeo?.metaTitle || "").length <= 60
                            ? "#059669"
                            : "#dc2626",
                      }}
                    >
                      {(model.photosSeo?.metaTitle || "").length}/60
                    </Typography>
                  </Box>
                  <TextField
                    fullWidth
                    size="small"
                    value={model.photosSeo?.metaTitle || ""}
                    onChange={(e) => updatePhotosSeo("metaTitle", e.target.value)}
                    placeholder={`e.g. ${model.name} Photos, HD Galleries & Pictures`}
                    helperText='Max 60 chars. Do NOT include "| VIXN" (added automatically).'
                    slotProps={{
                      htmlInput: { maxLength: 60 },
                      input: {
                        sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem" },
                      },
                      formHelperText: { sx: { fontSize: "0.6875rem", color: textSecondary } },
                    }}
                  />
                </Box>

                {/* Photos Page Meta Description */}
                <Box>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 0.75 }}>
                    <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel }}>
                      Photos Meta Description
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: "0.6875rem",
                        fontWeight: 700,
                        color:
                          (model.photosSeo?.metaDescription || "").length === 0
                            ? textSecondary
                            : (model.photosSeo?.metaDescription || "").length <= 155
                            ? "#059669"
                            : "#dc2626",
                      }}
                    >
                      {(model.photosSeo?.metaDescription || "").length}/155
                    </Typography>
                  </Box>
                  <TextField
                    fullWidth
                    multiline
                    rows={2.5}
                    value={model.photosSeo?.metaDescription || ""}
                    onChange={(e) => updatePhotosSeo("metaDescription", e.target.value)}
                    placeholder={`e.g. Browse all exclusive high-definition photoshoot pictures and photo sets of ${model.name} on VIXN.`}
                    helperText="Strict limit: 155 characters for search engines."
                    slotProps={{
                      htmlInput: { maxLength: 155 },
                      input: {
                        sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem" },
                      },
                      formHelperText: { sx: { fontSize: "0.6875rem", color: textSecondary } },
                    }}
                  />
                </Box>

                {/* Photos SEO Keywords */}
                <Box>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 0.75 }}>
                    <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel }}>
                      Photo Specific Keywords
                    </Typography>
                    <Typography sx={{ fontSize: "0.6875rem", color: textSecondary }}>
                      {(model.photosSeo?.metaKeywords || []).length} keywords
                    </Typography>
                  </Box>
                  <Box sx={{ display: "flex", gap: 1 }}>
                    <TextField
                      fullWidth
                      size="small"
                      value={photoKeywordInput}
                      onChange={(e) => setPhotoKeywordInput(e.target.value)}
                      onKeyDown={(e) =>
                        e.key === "Enter" && (e.preventDefault(), handleAddPhotoKeyword())
                      }
                      placeholder="Add photo keyword and press Enter"
                      slotProps={{
                        input: {
                          sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem" },
                        },
                      }}
                    />
                    <Button
                      variant="outlined"
                      onClick={handleAddPhotoKeyword}
                      sx={{
                        borderRadius: 1,
                        borderColor: cardBorder,
                        color: textLabel,
                        textTransform: "none",
                        fontWeight: 600,
                        px: 2,
                        "&:hover": { borderColor: isDark ? "rgba(255, 255, 255, 0.2)" : "#cbd5e1", bgcolor: subcardBg },
                      }}
                    >
                      Add
                    </Button>
                    <Button
                      variant="outlined"
                      onClick={() => {
                        setBulkKeywordsTarget("photos");
                        setBulkKeywordsText("");
                        setBulkKeywordsOpen(true);
                      }}
                      startIcon={<PlaylistAddIcon sx={{ fontSize: 16 }} />}
                      sx={{
                        borderRadius: 1,
                        borderColor: cardBorder,
                        color: textLabel,
                        textTransform: "none",
                        fontWeight: 600,
                        px: 2,
                        whiteSpace: "nowrap",
                        "&:hover": { borderColor: isDark ? "rgba(255, 255, 255, 0.2)" : "#cbd5e1", bgcolor: subcardBg },
                      }}
                    >
                      Bulk
                    </Button>
                  </Box>

                  {(model.photosSeo?.metaKeywords || []).length > 0 && (
                    <Box
                      className="admin-well"
                      sx={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 0.75,
                        mt: 1.5,
                        maxHeight: 140,
                        overflowY: "auto",
                        p: 1.25,
                        borderRadius: 1,
                        bgcolor: subcardBg,
                        border: `1px solid ${cardBorder}`,
                      }}
                    >
                      {model.photosSeo?.metaKeywords?.map((kw) => (
                        <Chip
                          key={kw}
                          label={kw}
                          size="small"
                          onDelete={() => handleRemovePhotoKeyword(kw)}
                          sx={{
                            borderRadius: 1,
                            bgcolor: isDark ? "rgba(255, 255, 255, 0.06)" : "#ffffff",
                            border: `1px solid ${cardBorder}`,
                            fontWeight: 600,
                            fontSize: "0.75rem",
                            color: textLabel,
                          }}
                        />
                      ))}
                    </Box>
                  )}
                </Box>

                {/* Photos Intro Text */}
                <Box>
                  <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
                    Photo Gallery Editorial Story / Intro Paragraph
                  </Typography>
                  <TextField
                    fullWidth
                    multiline
                    rows={4}
                    value={model.photosSeo?.introText || ""}
                    onChange={(e) => updatePhotosSeo("introText", e.target.value)}
                    placeholder={`Write a descriptive intro for the photo gallery page describing ${model.name}'s photoshoot themes, styles, and photo highlights...`}
                    helperText="Rendered at the top of /model/[slug]/photos for crawlers and visitors."
                    slotProps={{
                      input: {
                        sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem", lineHeight: 1.5 },
                      },
                      formHelperText: { sx: { fontSize: "0.6875rem", color: textSecondary } },
                    }}
                  />
                </Box>
              </CardContent>
            </Card>
          </Box>

          {/* Right Column: SERP Preview */}
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
            <Card
              elevation={0}
              sx={{
                border: `1px solid ${cardBorder}`,
                borderRadius: 1.5,
                bgcolor: cardBg,
                position: "sticky",
                top: 20,
              }}
            >
              <CardHeader
                title={
                  <Typography sx={{ fontWeight: 700, fontSize: "0.75rem", textTransform: "uppercase", color: textSecondary, letterSpacing: "0.05em" }}>
                    Google Photos SERP Preview
                  </Typography>
                }
                sx={{ borderBottom: `1px solid ${dividerBorder}`, py: 1.5, px: 2 }}
              />
              <CardContent sx={{ p: 2 }}>
                <Box
                  className="admin-serp-preview"
                  sx={{
                    p: 2,
                    borderRadius: 1,
                    border: `1px solid ${cardBorder}`,
                    bgcolor: isDark ? "#090d16" : "#f8fafc",
                    display: "flex",
                    flexDirection: "column",
                    gap: 0.5,
                  }}
                >
                  <Typography
                    className="admin-serp-title"
                    sx={{
                      fontSize: "0.875rem",
                      fontWeight: 600,
                      color: isDark ? "#8ab4f8" : "#1a0dab",
                      lineHeight: 1.3,
                      textOverflow: "ellipsis",
                      overflow: "hidden",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {model.photosSeo?.metaTitle
                      ? `${model.photosSeo.metaTitle.replace(/\s*(?:[|\-–—:]|\bon\b)\s*VIXN/gi, "").trim()} | VIXN`
                      : `${model.name} Photos, HD Galleries & Pictures (${model.media?.filter((m) => m.type === "photo").length || 0}) | VIXN`}
                  </Typography>
                  <Typography
                    className="admin-serp-url"
                    sx={{
                      fontSize: "0.6875rem",
                      fontFamily: "monospace",
                      color: isDark ? "#81c995" : "#006621",
                      textOverflow: "ellipsis",
                      overflow: "hidden",
                      whiteSpace: "nowrap",
                    }}
                  >
                    https://vixn.fun/model/{model.slug}/photos
                  </Typography>
                  <Typography
                    className="admin-serp-desc"
                    sx={{
                      fontSize: "0.75rem",
                      color: isDark ? "#cbd5e1" : "#4d5156",
                      display: "-webkit-box",
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                      lineHeight: 1.4,
                    }}
                  >
                    {model.photosSeo?.metaDescription ||
                      `Browse all exclusive high-definition photoshoot pictures and photo sets of ${model.name} on VIXN.`}
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          </Box>
        </Box>
      )}

      {/* ======================================================== */}
      {/* 4. VIDEOS PAGE SEO TAB */}
      {/* ======================================================== */}
      {activeTab === "videos-seo" && isAdmin && (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", lg: "2fr 1fr" },
            gap: 2.5,
          }}
        >
          {/* Left Column */}
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
            <Card
              elevation={0}
              sx={{
                border: `1px solid ${cardBorder}`,
                borderRadius: 1.5,
                bgcolor: cardBg,
              }}
            >
              <CardHeader
                title={
                  <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <Typography sx={{ fontWeight: 700, fontSize: "0.95rem", color: textPrimary }}>
                      Dedicated Videos Page SEO &amp; Copy
                    </Typography>
                    <Chip
                      label={`/model/${model.slug}/videos`}
                      size="small"
                      sx={{
                        fontFamily: "monospace",
                        fontSize: "0.7rem",
                        borderRadius: 1,
                        bgcolor: subcardBg,
                        color: textSecondary,
                        border: `1px solid ${cardBorder}`,
                      }}
                    />
                  </Box>
                }
                subheader={
                  <Typography sx={{ fontSize: "0.75rem", color: textSecondary, mt: 0.25 }}>
                    Target &quot;{model.name} videos&quot;, &quot;{model.name} 4k clips&quot;, and streaming reel queries
                  </Typography>
                }
                sx={{ borderBottom: `1px solid ${dividerBorder}`, py: 1.75, px: 2.5 }}
              />
              <CardContent sx={{ p: 2.5, display: "flex", flexDirection: "column", gap: 2 }}>
                {/* Custom Page Heading (H1) */}
                <Box>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 0.75 }}>
                    <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel }}>
                      Custom Page Heading (H1)
                    </Typography>
                    <Typography sx={{ fontSize: "0.6875rem", color: textSecondary }}>
                      {(model.videosSeo?.heading || "").length}/80
                    </Typography>
                  </Box>
                  <TextField
                    fullWidth
                    size="small"
                    value={model.videosSeo?.heading || ""}
                    onChange={(e) => updateVideosSeo("heading", e.target.value)}
                    placeholder={`e.g. ${model.name} 4K Video Clips, Streams & Exclusive Reels`}
                    helperText={`Defaults dynamically to "${model.name} Video Showcase & Clips" if left blank.`}
                    slotProps={{
                      htmlInput: { maxLength: 80 },
                      input: {
                        sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem" },
                      },
                      formHelperText: { sx: { fontSize: "0.6875rem", color: textSecondary } },
                    }}
                  />
                </Box>

                {/* Videos Page Meta Title */}
                <Box>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 0.75 }}>
                    <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel }}>
                      Videos Meta Title
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: "0.6875rem",
                        fontWeight: 700,
                        color:
                          (model.videosSeo?.metaTitle || "").length === 0
                            ? textSecondary
                            : (model.videosSeo?.metaTitle || "").length <= 60
                            ? "#059669"
                            : "#dc2626",
                      }}
                    >
                      {(model.videosSeo?.metaTitle || "").length}/60
                    </Typography>
                  </Box>
                  <TextField
                    fullWidth
                    size="small"
                    value={model.videosSeo?.metaTitle || ""}
                    onChange={(e) => updateVideosSeo("metaTitle", e.target.value)}
                    placeholder={`e.g. ${model.name} Videos, 4K Clips & Streaming`}
                    helperText='Max 60 chars. Do NOT include "| VIXN" (added automatically).'
                    slotProps={{
                      htmlInput: { maxLength: 60 },
                      input: {
                        sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem" },
                      },
                      formHelperText: { sx: { fontSize: "0.6875rem", color: textSecondary } },
                    }}
                  />
                </Box>

                {/* Videos Page Meta Description */}
                <Box>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 0.75 }}>
                    <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel }}>
                      Videos Meta Description
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: "0.6875rem",
                        fontWeight: 700,
                        color:
                          (model.videosSeo?.metaDescription || "").length === 0
                            ? textSecondary
                            : (model.videosSeo?.metaDescription || "").length <= 155
                            ? "#059669"
                            : "#dc2626",
                      }}
                    >
                      {(model.videosSeo?.metaDescription || "").length}/155
                    </Typography>
                  </Box>
                  <TextField
                    fullWidth
                    multiline
                    rows={2.5}
                    value={model.videosSeo?.metaDescription || ""}
                    onChange={(e) => updateVideosSeo("metaDescription", e.target.value)}
                    placeholder={`e.g. Watch exclusive high-definition video clips, 4K reels, and streaming videos of ${model.name} on VIXN.`}
                    helperText="Strict limit: 155 characters for search engines."
                    slotProps={{
                      htmlInput: { maxLength: 155 },
                      input: {
                        sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem" },
                      },
                      formHelperText: { sx: { fontSize: "0.6875rem", color: textSecondary } },
                    }}
                  />
                </Box>

                {/* Videos SEO Keywords */}
                <Box>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 0.75 }}>
                    <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel }}>
                      Video Specific Keywords
                    </Typography>
                    <Typography sx={{ fontSize: "0.6875rem", color: textSecondary }}>
                      {(model.videosSeo?.metaKeywords || []).length} keywords
                    </Typography>
                  </Box>
                  <Box sx={{ display: "flex", gap: 1 }}>
                    <TextField
                      fullWidth
                      size="small"
                      value={videoKeywordInput}
                      onChange={(e) => setVideoKeywordInput(e.target.value)}
                      onKeyDown={(e) =>
                        e.key === "Enter" && (e.preventDefault(), handleAddVideoKeyword())
                      }
                      placeholder="Add video keyword and press Enter"
                      slotProps={{
                        input: {
                          sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem" },
                        },
                      }}
                    />
                    <Button
                      variant="outlined"
                      onClick={handleAddVideoKeyword}
                      sx={{
                        borderRadius: 1,
                        borderColor: cardBorder,
                        color: textLabel,
                        textTransform: "none",
                        fontWeight: 600,
                        px: 2,
                        "&:hover": { borderColor: isDark ? "rgba(255, 255, 255, 0.2)" : "#cbd5e1", bgcolor: subcardBg },
                      }}
                    >
                      Add
                    </Button>
                    <Button
                      variant="outlined"
                      onClick={() => {
                        setBulkKeywordsTarget("videos");
                        setBulkKeywordsText("");
                        setBulkKeywordsOpen(true);
                      }}
                      startIcon={<PlaylistAddIcon sx={{ fontSize: 16 }} />}
                      sx={{
                        borderRadius: 1,
                        borderColor: cardBorder,
                        color: textLabel,
                        textTransform: "none",
                        fontWeight: 600,
                        px: 2,
                        whiteSpace: "nowrap",
                        "&:hover": { borderColor: isDark ? "rgba(255, 255, 255, 0.2)" : "#cbd5e1", bgcolor: subcardBg },
                      }}
                    >
                      Bulk
                    </Button>
                  </Box>

                  {(model.videosSeo?.metaKeywords || []).length > 0 && (
                    <Box
                      className="admin-well"
                      sx={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 0.75,
                        mt: 1.5,
                        maxHeight: 140,
                        overflowY: "auto",
                        p: 1.25,
                        borderRadius: 1,
                        bgcolor: subcardBg,
                        border: `1px solid ${cardBorder}`,
                      }}
                    >
                      {model.videosSeo?.metaKeywords?.map((kw) => (
                        <Chip
                          key={kw}
                          label={kw}
                          size="small"
                          onDelete={() => handleRemoveVideoKeyword(kw)}
                          sx={{
                            borderRadius: 1,
                            bgcolor: isDark ? "rgba(255, 255, 255, 0.06)" : "#ffffff",
                            border: `1px solid ${cardBorder}`,
                            fontWeight: 600,
                            fontSize: "0.75rem",
                            color: textLabel,
                          }}
                        />
                      ))}
                    </Box>
                  )}
                </Box>

                {/* Videos Intro Text */}
                <Box>
                  <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
                    Video Showcase Editorial Story / Intro Paragraph
                  </Typography>
                  <TextField
                    fullWidth
                    multiline
                    rows={4}
                    value={model.videosSeo?.introText || ""}
                    onChange={(e) => updateVideosSeo("introText", e.target.value)}
                    placeholder={`Write a descriptive intro for the video page describing ${model.name}'s video streams, clip formats, quality, and highlights...`}
                    helperText="Rendered at the top of /model/[slug]/videos for crawlers and visitors."
                    slotProps={{
                      input: {
                        sx: { borderRadius: 1, bgcolor: subcardBg, color: textPrimary, fontSize: "0.875rem", lineHeight: 1.5 },
                      },
                      formHelperText: { sx: { fontSize: "0.6875rem", color: textSecondary } },
                    }}
                  />
                </Box>
              </CardContent>
            </Card>
          </Box>

          {/* Right Column: SERP Preview */}
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
            <Card
              elevation={0}
              sx={{
                border: `1px solid ${cardBorder}`,
                borderRadius: 1.5,
                bgcolor: cardBg,
                position: "sticky",
                top: 20,
              }}
            >
              <CardHeader
                title={
                  <Typography sx={{ fontWeight: 700, fontSize: "0.75rem", textTransform: "uppercase", color: textSecondary, letterSpacing: "0.05em" }}>
                    Google Videos SERP Preview
                  </Typography>
                }
                sx={{ borderBottom: `1px solid ${dividerBorder}`, py: 1.5, px: 2 }}
              />
              <CardContent sx={{ p: 2 }}>
                <Box
                  className="admin-serp-preview"
                  sx={{
                    p: 2,
                    borderRadius: 1,
                    border: `1px solid ${cardBorder}`,
                    bgcolor: isDark ? "#090d16" : "#f8fafc",
                    display: "flex",
                    flexDirection: "column",
                    gap: 0.5,
                  }}
                >
                  <Typography
                    className="admin-serp-title"
                    sx={{
                      fontSize: "0.875rem",
                      fontWeight: 600,
                      color: isDark ? "#8ab4f8" : "#1a0dab",
                      lineHeight: 1.3,
                      textOverflow: "ellipsis",
                      overflow: "hidden",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {model.videosSeo?.metaTitle
                      ? `${model.videosSeo.metaTitle.replace(/\s*(?:[|\-–—:]|\bon\b)\s*VIXN/gi, "").trim()} | VIXN`
                      : `${model.name} Videos, 4K Clips & Streaming (${model.media?.filter((m) => m.type === "video").length || 0}) | VIXN`}
                  </Typography>
                  <Typography
                    className="admin-serp-url"
                    sx={{
                      fontSize: "0.6875rem",
                      fontFamily: "monospace",
                      color: isDark ? "#81c995" : "#006621",
                      textOverflow: "ellipsis",
                      overflow: "hidden",
                      whiteSpace: "nowrap",
                    }}
                  >
                    https://vixn.fun/model/{model.slug}/videos
                  </Typography>
                  <Typography
                    className="admin-serp-desc"
                    sx={{
                      fontSize: "0.75rem",
                      color: isDark ? "#cbd5e1" : "#4d5156",
                      display: "-webkit-box",
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                      lineHeight: 1.4,
                    }}
                  >
                    {model.videosSeo?.metaDescription ||
                      `Watch exclusive high-definition video clips, 4K reels, and streaming videos of ${model.name} on VIXN.`}
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          </Box>
        </Box>
      )}

      {/* ======================================================== */}
      {/* 5. MEDIA SETS TAB */}
      {/* ======================================================== */}
      {activeTab === "media" && (
        <Card
          elevation={0}
          sx={{
            border: `1px solid ${cardBorder}`,
            borderRadius: 1.5,
            bgcolor: cardBg,
          }}
        >
          <Box
            sx={{
              display: "flex",
              flexDirection: { xs: "column", sm: "row" },
              alignItems: { xs: "flex-start", sm: "center" },
              justifyContent: "space-between",
              p: 2.5,
              borderBottom: `1px solid ${dividerBorder}`,
              gap: 2,
            }}
          >
            <Box>
              <Typography sx={{ fontWeight: 700, fontSize: "0.95rem", color: textPrimary }}>
                Media Sets Gallery
              </Typography>
            </Box>

            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Button
                variant="outlined"
                size="small"
                onClick={() => {
                  setBulkLinksText("");
                  setBulkLinksError("");
                  setBulkLinksDialogOpen(true);
                }}
                startIcon={<LinkIcon sx={{ fontSize: 16 }} />}
                sx={{
                  borderRadius: 1,
                  borderColor: isDark ? "rgba(2, 132, 199, 0.5)" : "#0284c7",
                  color: isDark ? "#38bdf8" : "#0284c7",
                  bgcolor: isDark ? "rgba(2, 132, 199, 0.12)" : "#f0f9ff",
                  fontSize: "0.8125rem",
                  fontWeight: 600,
                  textTransform: "none",
                  px: 1.75,
                  py: 0.75,
                  "&:hover": {
                    borderColor: "#38bdf8",
                    bgcolor: isDark ? "rgba(2, 132, 199, 0.2)" : "#e0f2fe",
                    color: isDark ? "#7dd3fc" : "#0369a1",
                  },
                }}
              >
                Upload Photo with Link
              </Button>

              <Button
                variant="outlined"
                size="small"
                onClick={() => {
                  setCrawlTargetType("all");
                  setCrawlUrl("");
                  setPastedHtml("");
                  setCrawlError("");
                  setCrawlMode("url");
                  setCrawlDialogOpen(true);
                }}
                startIcon={<SmartToyIcon sx={{ fontSize: 16 }} />}
                sx={{
                  borderRadius: 1,
                  borderColor: isDark ? "rgba(124, 58, 237, 0.5)" : "#7c3aed",
                  color: isDark ? "#a78bfa" : "#7c3aed",
                  bgcolor: isDark ? "rgba(124, 58, 237, 0.12)" : "transparent",
                  fontSize: "0.8125rem",
                  fontWeight: 600,
                  textTransform: "none",
                  px: 1.75,
                  py: 0.75,
                  "&:hover": {
                    borderColor: "#a78bfa",
                    bgcolor: isDark ? "rgba(124, 58, 237, 0.2)" : "#f5f3ff",
                    color: isDark ? "#c4b5fd" : "#6d28d9",
                  },
                }}
              >
                AI Import
              </Button>

              <Button
                variant="outlined"
                size="small"
                onClick={() => {
                  setCrawlTargetType("photo");
                  setCrawlUrl("");
                  setPastedHtml("");
                  setCrawlError("");
                  setCrawlMode("url");
                  setCrawlDialogOpen(true);
                }}
                startIcon={<CameraIcon sx={{ fontSize: 16 }} />}
                sx={{
                  borderRadius: 1,
                  borderColor: isDark ? "rgba(5, 150, 105, 0.5)" : "#059669",
                  color: isDark ? "#34d399" : "#059669",
                  bgcolor: isDark ? "rgba(5, 150, 105, 0.12)" : "#f0fdf4",
                  fontSize: "0.8125rem",
                  fontWeight: 600,
                  textTransform: "none",
                  px: 1.75,
                  py: 0.75,
                  "&:hover": {
                    borderColor: "#34d399",
                    bgcolor: isDark ? "rgba(5, 150, 105, 0.2)" : "#dcfce7",
                    color: isDark ? "#6ee7b7" : "#047857",
                  },
                }}
              >
                AI Import Image
              </Button>

              <Button
                variant="outlined"
                size="small"
                onClick={() => {
                  setCrawlTargetType("photo");
                  setCrawlUrl("");
                  setPastedHtml("");
                  setCrawlError("");
                  setCrawlMode("google_social");
                  setCrawlDialogOpen(true);
                }}
                startIcon={<TravelExploreIcon sx={{ fontSize: 16 }} />}
                sx={{
                  borderRadius: 1,
                  borderColor: isDark ? "rgba(234, 88, 12, 0.5)" : "#ea580c",
                  color: isDark ? "#fb923c" : "#ea580c",
                  bgcolor: isDark ? "rgba(234, 88, 12, 0.12)" : "#fff7ed",
                  fontSize: "0.8125rem",
                  fontWeight: 600,
                  textTransform: "none",
                  px: 1.75,
                  py: 0.75,
                  "&:hover": {
                    borderColor: "#fb923c",
                    bgcolor: isDark ? "rgba(234, 88, 12, 0.2)" : "#ffedd5",
                    color: isDark ? "#fdba74" : "#c2410c",
                  },
                }}
              >
                Google & Social Images
              </Button>

              <Button
                variant="outlined"
                size="small"
                onClick={() => {
                  setUploadType("photo");
                  setUploadDialogOpen(true);
                }}
                startIcon={<CloudUploadIcon sx={{ fontSize: 16 }} />}
                sx={{
                  borderRadius: 1,
                  borderColor: cardBorder,
                  color: textLabel,
                  bgcolor: isDark ? "rgba(255, 255, 255, 0.04)" : "transparent",
                  fontSize: "0.8125rem",
                  fontWeight: 600,
                  textTransform: "none",
                  px: 1.75,
                  py: 0.75,
                  "&:hover": {
                    borderColor: isDark ? "rgba(255, 255, 255, 0.25)" : "#cbd5e1",
                    bgcolor: isDark ? "rgba(255, 255, 255, 0.08)" : "#f8fafc",
                  },
                }}
              >
                Upload File
              </Button>

              <Button
                variant="contained"
                size="small"
                onClick={() => setMediaDialogOpen(true)}
                startIcon={<AddIcon sx={{ fontSize: 16 }} />}
                sx={{
                  borderRadius: 1,
                  bgcolor: isDark ? "#f43f5e" : "#0f172a",
                  color: "#ffffff",
                  fontSize: "0.8125rem",
                  fontWeight: 600,
                  textTransform: "none",
                  px: 1.75,
                  py: 0.75,
                  boxShadow: "none",
                  "&:hover": { bgcolor: isDark ? "#e11d48" : "#1e293b", boxShadow: "none" },
                }}
              >
                Add Direct URL
              </Button>
            </Box>
          </Box>

          <CardContent sx={{ p: 2.5 }}>
            {model.media.length === 0 ? (
              <Box sx={{ py: 10, textAlign: "center", maxWidth: 360, mx: "auto" }}>
                <PhotoLibraryIcon sx={{ fontSize: 42, color: isDark ? "#475569" : "#cbd5e1", mb: 1.5 }} />
                <Typography sx={{ fontWeight: 700, fontSize: "0.95rem", color: textPrimary }}>
                  No media assets in gallery
                </Typography>
                <Typography sx={{ fontSize: "0.75rem", color: textSecondary, mt: 0.5 }}>
                  Upload photos or configure external video links to populate the public media gallery.
                </Typography>
              </Box>
            ) : (
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "repeat(2, 1fr)",
                    sm: "repeat(3, 1fr)",
                    md: "repeat(4, 1fr)",
                  },
                  gap: 2,
                }}
              >
                {model.media.map((item) => (
                  <Card
                    key={item._id}
                    elevation={0}
                    className="admin-media-card"
                    sx={{
                      border: `1px solid ${cardBorder}`,
                      borderRadius: 1.5,
                      overflow: "hidden",
                      position: "relative",
                      bgcolor: cardBg,
                      transition: "all 0.15s ease",
                      "&:hover": {
                        borderColor: isDark ? "rgba(244, 63, 94, 0.4)" : "#cbd5e1",
                      },
                      "&:hover .delete-btn": { opacity: 1 },
                    }}
                  >
                    {item.type === "photo" ? (
                      <Box
                        component="img"
                        src={item.url}
                        alt={item.alt || item.title}
                        sx={{
                          width: "100%",
                          height: 180,
                          objectFit: "cover",
                          display: "block",
                        }}
                      />
                    ) : (
                      <Box
                        sx={{
                          position: "relative",
                          width: "100%",
                          height: 180,
                          bgcolor: "#090d16",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          overflow: "hidden",
                        }}
                      >
                        {item.thumbnail ? (
                          <Box
                            component="img"
                            src={item.thumbnail}
                            alt={item.title || "Video thumbnail"}
                            sx={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                              opacity: 0.75,
                            }}
                          />
                        ) : null}
                        <Box
                          sx={{
                            position: "absolute",
                            inset: 0,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            bgcolor: "rgba(0,0,0,0.25)",
                          }}
                        >
                          <Box
                            sx={{
                              width: 38,
                              height: 38,
                              borderRadius: "50%",
                              bgcolor: "rgba(255,255,255,0.25)",
                              backdropFilter: "blur(4px)",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              color: "#ffffff",
                            }}
                          >
                            <MovieIcon sx={{ fontSize: 20 }} />
                          </Box>
                        </Box>

                        <Box sx={{ position: "absolute", top: 8, left: 8, display: "flex", gap: 0.5 }}>
                          <Chip
                            label="VIDEO"
                            size="small"
                            sx={{
                              height: 18,
                              fontSize: "0.6rem",
                              fontWeight: 700,
                              borderRadius: 1,
                              bgcolor: isDark ? "rgba(244, 63, 94, 0.2)" : "#0f172a",
                              color: isDark ? "#fb7185" : "#ffffff",
                              border: isDark ? "1px solid rgba(244, 63, 94, 0.3)" : "none",
                            }}
                          />
                          {item.isExternal && (
                            <Chip
                              label="REDIRECT"
                              size="small"
                              icon={<OpenInNewIcon sx={{ fontSize: "10px !important", color: "#ffffff" }} />}
                              sx={{
                                height: 18,
                                fontSize: "0.6rem",
                                fontWeight: 700,
                                borderRadius: 1,
                                bgcolor: "#2563eb",
                                color: "#ffffff",
                              }}
                            />
                          )}
                        </Box>
                      </Box>
                    )}

                    <Box sx={{ p: 1.5 }}>
                      <Typography
                        sx={{
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          color: textPrimary,
                          lineHeight: 1.3,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {item.title || "Untitled Media"}
                      </Typography>
                      <Typography
                        sx={{
                          fontSize: "0.6875rem",
                          color: textSecondary,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          mt: 0.25,
                        }}
                      >
                        {item.alt || "No SEO alt text"}
                      </Typography>

                      {item.keywords && item.keywords.length > 0 && (
                        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mt: 1 }}>
                          {item.keywords.slice(0, 2).map((kw, ki) => (
                            <Chip
                              key={ki}
                              label={`#${kw}`}
                              size="small"
                              sx={{
                                height: 16,
                                fontSize: "0.625rem",
                                fontWeight: 600,
                                borderRadius: 0.75,
                                bgcolor: isDark ? "rgba(255, 255, 255, 0.06)" : "#f1f5f9",
                                color: isDark ? "#cbd5e1" : "#475569",
                              }}
                            />
                          ))}
                          {item.keywords.length > 2 && (
                            <Typography sx={{ fontSize: "0.625rem", color: textSecondary, alignSelf: "center" }}>
                              +{item.keywords.length - 2}
                            </Typography>
                          )}
                        </Box>
                      )}
                    </Box>

                    {/* Delete button on hover */}
                    <IconButton
                      size="small"
                      className="delete-btn"
                      onClick={() => {
                        setMediaToDelete(item);
                        setDeleteMediaDialogOpen(true);
                      }}
                      sx={{
                        position: "absolute",
                        top: 8,
                        right: 8,
                        bgcolor: "rgba(255,255,255,0.9)",
                        color: "#dc2626",
                        p: 0.5,
                        opacity: 0,
                        transition: "opacity 0.15s ease",
                        "&:hover": { bgcolor: "#dc2626", color: "#ffffff" },
                      }}
                    >
                      <CloseIcon sx={{ fontSize: 14 }} />
                    </IconButton>
                  </Card>
                ))}
              </Box>
            )}
          </CardContent>
        </Card>
      )}

      {/* ======================================================== */}
      {/* DIALOGS */}
      {/* ======================================================== */}

      {/* 1. File Upload Dialog */}
      <Dialog
        open={uploadDialogOpen}
        onClose={() => !uploading && setUploadDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        slotProps={{
          paper: {
            elevation: 4,
            sx: { borderRadius: 1.5, border: "1px solid #e2e8f0" },
          },
        }}
      >
        <DialogTitle component="div" sx={{ pt: 2.5, px: 3, pb: 1, borderBottom: `1px solid ${dividerBorder}` }}>
          <Typography variant="h6" sx={{ fontWeight: 800, color: textPrimary, fontSize: "1.125rem" }}>
            Upload Media to Gallery
          </Typography>
          <Typography variant="body2" sx={{ color: textSecondary, fontSize: "0.75rem", mt: 0.25 }}>
            Upload high-resolution photos or configure video redirect streams
          </Typography>
        </DialogTitle>

        <DialogContent sx={{ px: 3, py: 1.5, display: "flex", flexDirection: "column", gap: 2 }}>
          {/* Media Type Switcher */}
          <Box sx={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 1,
            bgcolor: isDark ? "rgba(255, 255, 255, 0.05)" : "#f1f5f9",
            p: 0.5,
            borderRadius: 1,
            border: isDark ? `1px solid ${cardBorder}` : "none",
          }}>
            <Button
              size="small"
              onClick={() => setUploadType("photo")}
              startIcon={<CameraIcon sx={{ fontSize: 16 }} />}
              sx={{
                borderRadius: 1,
                textTransform: "none",
                fontWeight: 600,
                fontSize: "0.75rem",
                ...(uploadType === "photo"
                  ? {
                      bgcolor: isDark ? "#0f1422" : "#ffffff",
                      color: isDark ? "#f8fafc" : "#0f172a",
                      boxShadow: isDark ? "0 1px 3px rgba(0,0,0,0.4)" : "0 1px 3px rgba(0,0,0,0.05)",
                    }
                  : { color: textSecondary }),
              }}
            >
              Photo (Image File)
            </Button>
            <Button
              size="small"
              onClick={() => setUploadType("video")}
              startIcon={<MovieIcon sx={{ fontSize: 16 }} />}
              sx={{
                borderRadius: 1,
                textTransform: "none",
                fontWeight: 600,
                fontSize: "0.75rem",
                ...(uploadType === "video"
                  ? {
                      bgcolor: isDark ? "#0f1422" : "#ffffff",
                      color: isDark ? "#f8fafc" : "#0f172a",
                      boxShadow: isDark ? "0 1px 3px rgba(0,0,0,0.4)" : "0 1px 3px rgba(0,0,0,0.05)",
                    }
                  : { color: textSecondary }),
              }}
            >
              Video (Redirect Stream)
            </Button>
          </Box>

          {/* Photo File Dropzone */}
          {uploadType === "photo" && (
            <Box>
              <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
                Select Image File *
              </Typography>
              {!uploadFile ? (
                <label style={{ cursor: "pointer", display: "block" }}>
                  <Box
                    className="admin-dropzone"
                    sx={{
                      height: 120,
                      borderRadius: 1,
                      border: isDark ? "2px dashed rgba(255, 255, 255, 0.15)" : "2px dashed #cbd5e1",
                      bgcolor: subcardBg,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 0.5,
                      "&:hover": {
                        bgcolor: isDark ? "rgba(255, 255, 255, 0.05)" : "#f1f5f9",
                        borderColor: isDark ? "#f43f5e" : "#94a3b8",
                      },
                    }}
                  >
                    <CloudUploadIcon sx={{ fontSize: 28, color: textSecondary }} />
                    <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textPrimary }}>
                      Click to choose image file
                    </Typography>
                    <Typography sx={{ fontSize: "0.6875rem", color: textSecondary }}>
                      JPG, PNG, WebP, AVIF (Max 50MB)
                    </Typography>
                  </Box>
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    onChange={(e) => handleSelectUploadFile(e.target.files?.[0] || null)}
                  />
                </label>
              ) : (
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1.5,
                    p: 1.5,
                    borderRadius: 1,
                    border: `1px solid ${cardBorder}`,
                    bgcolor: subcardBg,
                  }}
                >
                  <Box
                    component="img"
                    src={uploadPreview}
                    alt="Preview"
                    sx={{ width: 56, height: 56, objectFit: "cover", borderRadius: 1, border: `1px solid ${cardBorder}` }}
                  />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: "0.8125rem", fontWeight: 700, color: textPrimary }} noWrap>
                      {uploadFile.name}
                    </Typography>
                    <Typography sx={{ fontSize: "0.6875rem", color: textSecondary }}>
                      {(uploadFile.size / (1024 * 1024)).toFixed(2)} MB
                    </Typography>
                  </Box>
                  <Button
                    size="small"
                    color="error"
                    onClick={() => {
                      setUploadFile(null);
                      setUploadPreview("");
                    }}
                    sx={{ textTransform: "none", fontSize: "0.75rem" }}
                  >
                    Change
                  </Button>
                </Box>
              )}
            </Box>
          )}

          {/* Video Stream URL */}
          {uploadType === "video" && (
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
              <Box>
                <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
                  Video Stream / Redirect URL *
                </Typography>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="https://.../video-streaming-page"
                  value={uploadForm.videoUrl}
                  onChange={(e) => setUploadForm({ ...uploadForm, videoUrl: e.target.value })}
                  slotProps={{
                    input: { sx: { borderRadius: 1, bgcolor: subcardBg, fontSize: "0.875rem" } },
                  }}
                />
              </Box>

              <Box>
                <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
                  Video Poster / Thumbnail Image
                </Typography>
                <Box sx={{ display: "flex", gap: 1 }}>
                  <TextField
                    fullWidth
                    size="small"
                    placeholder="Poster image URL"
                    value={uploadForm.thumbnailUrl}
                    onChange={(e) => setUploadForm({ ...uploadForm, thumbnailUrl: e.target.value })}
                    slotProps={{
                      input: { sx: { borderRadius: 1, bgcolor: subcardBg, fontSize: "0.875rem" } },
                    }}
                  />
                  <label style={{ cursor: "pointer" }}>
                    <Button
                      variant="outlined"
                      size="small"
                      component="span"
                      startIcon={<CloudUploadIcon sx={{ fontSize: 16 }} />}
                      sx={{
                        borderRadius: 1,
                        borderColor: cardBorder,
                        color: textLabel,
                        fontSize: "0.75rem",
                        textTransform: "none",
                        fontWeight: 600,
                        whiteSpace: "nowrap",
                        py: 0.9,
                      }}
                    >
                      Browse
                    </Button>
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: "none" }}
                      onChange={(e) => handleSelectThumbnailFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </Box>
              </Box>
            </Box>
          )}

          {/* Shared Metadata Fields */}
          <Box>
            <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
              Title Caption
            </Typography>
            <TextField
              fullWidth
              size="small"
              placeholder={uploadType === "video" ? "e.g. 4K Studio Session 01" : "e.g. Portrait Shoot in Studio"}
              value={uploadForm.title}
              onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })}
              slotProps={{
                input: { sx: { borderRadius: 1, bgcolor: subcardBg, fontSize: "0.875rem" } },
              }}
            />
          </Box>

          <Box>
            <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
              Alt Text (SEO Image/Video Ranking)
            </Typography>
            <TextField
              fullWidth
              size="small"
              placeholder={`e.g. ${model.name} photoshoot in studio`}
              value={uploadForm.alt}
              onChange={(e) => setUploadForm({ ...uploadForm, alt: e.target.value })}
              slotProps={{
                input: { sx: { borderRadius: 1, bgcolor: subcardBg, fontSize: "0.875rem" } },
              }}
            />
          </Box>

          <Box>
            <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
              SEO Keywords (Comma-separated)
            </Typography>
            <TextField
              fullWidth
              size="small"
              placeholder="e.g. bikini, glamour, photoshoot, 4k"
              value={uploadForm.keywords}
              onChange={(e) => setUploadForm({ ...uploadForm, keywords: e.target.value })}
              slotProps={{
                input: { sx: { borderRadius: 1, bgcolor: subcardBg, fontSize: "0.875rem" } },
              }}
            />
          </Box>
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2, borderTop: `1px solid ${dividerBorder}`, gap: 1 }}>
          <Button
            variant="outlined"
            onClick={() => setUploadDialogOpen(false)}
            disabled={uploading}
            sx={{
              borderRadius: 1,
              borderColor: cardBorder,
              color: textSecondary,
              textTransform: "none",
              fontWeight: 600,
              fontSize: "0.8125rem",
              "&:hover": { borderColor: isDark ? "rgba(255, 255, 255, 0.25)" : "#cbd5e1", bgcolor: isDark ? "rgba(255, 255, 255, 0.08)" : "#f8fafc" },
            }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handlePerformUpload}
            disabled={uploading}
            sx={{
              borderRadius: 1,
              bgcolor: isDark ? "#f43f5e" : "#0f172a",
              color: "#ffffff",
              textTransform: "none",
              fontWeight: 600,
              fontSize: "0.8125rem",
              boxShadow: "none",
              "&:hover": { bgcolor: isDark ? "#e11d48" : "#1e293b", boxShadow: "none" },
            }}
          >
            {uploading ? "Uploading & Adding..." : "Add to Media Set"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* 2. Direct Media URL Dialog */}
      <Dialog
        open={mediaDialogOpen}
        onClose={() => !directMediaAdding && setMediaDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        slotProps={{
          paper: {
            elevation: 4,
            sx: { borderRadius: 1.5, border: `1px solid ${cardBorder}`, bgcolor: cardBg },
          },
        }}
      >
        <DialogTitle component="div" sx={{ pt: 2.5, px: 3, pb: 1, borderBottom: `1px solid ${dividerBorder}` }}>
          <Typography variant="h6" sx={{ fontWeight: 800, color: textPrimary, fontSize: "1.125rem" }}>
            Add Media by URL
          </Typography>
          <Typography variant="body2" sx={{ color: textSecondary, fontSize: "0.75rem", mt: 0.25 }}>
            Link externally hosted images or streaming video urls
          </Typography>
        </DialogTitle>

        <DialogContent sx={{ px: 3, py: 1.5, display: "flex", flexDirection: "column", gap: 2 }}>
          <Box>
            <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
              Media Type
            </Typography>
            <FormControl fullWidth size="small">
              <Select
                value={newMedia.type}
                onChange={(e) =>
                  setNewMedia({ ...newMedia, type: e.target.value as "photo" | "video" })
                }
                sx={{ borderRadius: 1, bgcolor: subcardBg, fontSize: "0.875rem" }}
              >
                <MenuItem value="photo">Photo</MenuItem>
                <MenuItem value="video">Video (Redirect Stream)</MenuItem>
              </Select>
            </FormControl>
          </Box>

          <Box>
            <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
              {newMedia.type === "video" ? "Video Stream URL *" : "Photo Image URL *"}
            </Typography>
            <TextField
              fullWidth
              size="small"
              placeholder={newMedia.type === "video" ? "https://.../video-stream" : "https://.../photo.jpg"}
              value={newMedia.url}
              onChange={(e) => setNewMedia({ ...newMedia, url: e.target.value })}
              slotProps={{
                input: { sx: { borderRadius: 1, bgcolor: subcardBg, fontSize: "0.875rem" } },
              }}
            />
          </Box>

          {newMedia.type === "video" && (
            <Box>
              <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
                Video Thumbnail / Poster Image URL
              </Typography>
              <TextField
                fullWidth
                size="small"
                placeholder="https://.../video-thumbnail.jpg"
                value={newMedia.thumbnail}
                onChange={(e) => setNewMedia({ ...newMedia, thumbnail: e.target.value })}
                slotProps={{
                  input: { sx: { borderRadius: 1, bgcolor: subcardBg, fontSize: "0.875rem" } },
                }}
              />
            </Box>
          )}

          <Box>
            <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
              Title Caption
            </Typography>
            <TextField
              fullWidth
              size="small"
              placeholder="e.g. Exclusive Studio Session 01"
              value={newMedia.title}
              onChange={(e) => setNewMedia({ ...newMedia, title: e.target.value })}
              slotProps={{
                input: { sx: { borderRadius: 1, bgcolor: subcardBg, fontSize: "0.875rem" } },
              }}
            />
          </Box>

          <Box>
            <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
              Alt Text (SEO Image Ranking)
            </Typography>
            <TextField
              fullWidth
              size="small"
              placeholder="Descriptive text for search engine images"
              value={newMedia.alt}
              onChange={(e) => setNewMedia({ ...newMedia, alt: e.target.value })}
              slotProps={{
                input: { sx: { borderRadius: 1, bgcolor: subcardBg, fontSize: "0.875rem" } },
              }}
            />
          </Box>

          <Box>
            <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: textLabel, mb: 0.75 }}>
              SEO Keywords (Comma-separated)
            </Typography>
            <TextField
              fullWidth
              size="small"
              placeholder="e.g. glamour, portrait, 4k"
              value={newMedia.keywords}
              onChange={(e) => setNewMedia({ ...newMedia, keywords: e.target.value })}
              slotProps={{
                input: { sx: { borderRadius: 1, bgcolor: subcardBg, fontSize: "0.875rem" } },
              }}
            />
          </Box>
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2, borderTop: `1px solid ${dividerBorder}`, gap: 1 }}>
          <Button
            variant="outlined"
            onClick={() => setMediaDialogOpen(false)}
            disabled={directMediaAdding}
            sx={{
              borderRadius: 1,
              borderColor: cardBorder,
              color: textSecondary,
              textTransform: "none",
              fontWeight: 600,
              fontSize: "0.8125rem",
              "&:hover": { borderColor: isDark ? "rgba(255, 255, 255, 0.25)" : "#cbd5e1", bgcolor: isDark ? "rgba(255, 255, 255, 0.08)" : "#f8fafc" },
            }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleAddMedia}
            disabled={directMediaAdding}
            sx={{
              borderRadius: 1,
              bgcolor: isDark ? "#f43f5e" : "#0f172a",
              color: "#ffffff",
              textTransform: "none",
              fontWeight: 600,
              fontSize: "0.8125rem",
              boxShadow: "none",
              "&:hover": { bgcolor: isDark ? "#e11d48" : "#1e293b", boxShadow: "none" },
            }}
          >
            {directMediaAdding ? "Adding..." : "Add to Gallery"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* 3. Bulk Keywords Dialog */}
      <Dialog
        open={bulkKeywordsOpen}
        onClose={() => setBulkKeywordsOpen(false)}
        maxWidth="sm"
        fullWidth
        slotProps={{
          paper: {
            elevation: 4,
            sx: { borderRadius: 1.5, border: `1px solid ${cardBorder}`, bgcolor: cardBg },
          },
        }}
      >
        <DialogTitle component="div" sx={{ pt: 2.5, px: 3, pb: 1, borderBottom: `1px solid ${dividerBorder}` }}>
          <Typography variant="h6" sx={{ fontWeight: 800, color: textPrimary, fontSize: "1.125rem" }}>
            Add Keywords in Bulk
          </Typography>
          <Typography variant="body2" sx={{ color: textSecondary, fontSize: "0.75rem", mt: 0.25 }}>
            Paste keywords line-by-line or comma-separated. Duplicates will be deduplicated.
          </Typography>
        </DialogTitle>

        <DialogContent sx={{ px: 3, py: 1.5, display: "flex", flexDirection: "column", gap: 1.5 }}>
          <TextField
            fullWidth
            multiline
            rows={8}
            placeholder={`aditi mistry photos\naditi mistry 4k videos\naditi mistry instagram\naditi mistry full portfolio`}
            value={bulkKeywordsText}
            onChange={(e) => setBulkKeywordsText(e.target.value)}
            slotProps={{
              input: {
                sx: {
                  borderRadius: 1,
                  bgcolor: subcardBg,
                  fontSize: "0.8125rem",
                  fontFamily: "monospace",
                  lineHeight: 1.6,
                },
              },
            }}
          />
          <Typography sx={{ fontSize: "0.75rem", color: textSecondary }}>
            Detected:{" "}
            <strong style={{ color: textPrimary }}>
              {
                bulkKeywordsText
                  .split(/\r?\n|,/)
                  .map((k) => k.trim())
                  .filter(Boolean).length
              }
            </strong>{" "}
            keywords
          </Typography>
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2, borderTop: `1px solid ${dividerBorder}`, gap: 1 }}>
          <Button
            variant="outlined"
            onClick={() => setBulkKeywordsOpen(false)}
            sx={{
              borderRadius: 1,
              borderColor: cardBorder,
              color: textSecondary,
              textTransform: "none",
              fontWeight: 600,
              fontSize: "0.8125rem",
              "&:hover": { borderColor: isDark ? "rgba(255, 255, 255, 0.25)" : "#cbd5e1", bgcolor: isDark ? "rgba(255, 255, 255, 0.08)" : "#f8fafc" },
            }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleAddBulkKeywords}
            disabled={!bulkKeywordsText.trim()}
            sx={{
              borderRadius: 1,
              bgcolor: isDark ? "#f43f5e" : "#0f172a",
              color: "#ffffff",
              textTransform: "none",
              fontWeight: 600,
              fontSize: "0.8125rem",
              boxShadow: "none",
              "&:hover": { bgcolor: isDark ? "#e11d48" : "#1e293b", boxShadow: "none" },
            }}
          >
            Add Keywords
          </Button>
        </DialogActions>
      </Dialog>

      {/* 4. Delete Media Confirmation Dialog */}
      <Dialog
        open={deleteMediaDialogOpen}
        onClose={() => setDeleteMediaDialogOpen(false)}
        maxWidth="xs"
        fullWidth
        slotProps={{
          paper: {
            elevation: 4,
            sx: { borderRadius: 1.5, border: `1px solid ${cardBorder}`, bgcolor: cardBg },
          },
        }}
      >
        <DialogTitle component="div" sx={{ pt: 2.5, px: 3, pb: 1, borderBottom: `1px solid ${dividerBorder}` }}>
          <Typography sx={{ fontWeight: 800, color: textPrimary, fontSize: "1.0625rem" }}>
            Delete Media Item?
          </Typography>
        </DialogTitle>
        <DialogContent sx={{ px: 3, py: 1.5 }}>
          <DialogContentText sx={{ fontSize: "0.8125rem", color: textSecondary }}>
            Are you sure you want to remove &quot;{mediaToDelete?.title || "this media item"}&quot; from this model&apos;s gallery?
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2, borderTop: `1px solid ${dividerBorder}`, gap: 1 }}>
          <Button
            variant="outlined"
            onClick={() => {
              setDeleteMediaDialogOpen(false);
              setMediaToDelete(null);
            }}
            sx={{
              borderRadius: 1,
              borderColor: cardBorder,
              color: textSecondary,
              textTransform: "none",
              fontWeight: 600,
              fontSize: "0.8125rem",
              "&:hover": { borderColor: isDark ? "rgba(255, 255, 255, 0.25)" : "#cbd5e1", bgcolor: isDark ? "rgba(255, 255, 255, 0.08)" : "#f8fafc" },
            }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleDeleteMedia}
            sx={{
              borderRadius: 1,
              textTransform: "none",
              fontWeight: 600,
              fontSize: "0.8125rem",
              boxShadow: "none",
              "&:hover": { boxShadow: "none" },
            }}
          >
            Delete Media
          </Button>
        </DialogActions>
      </Dialog>

      {/* 4.5. Bulk Upload Photo with Links Dialog (Direct, No AI) */}
      <Dialog
        open={bulkLinksDialogOpen}
        onClose={() => !bulkLinksUploading && setBulkLinksDialogOpen(false)}
        maxWidth="md"
        fullWidth
        slotProps={{
          paper: {
            elevation: 6,
            sx: { borderRadius: 2, border: `1px solid ${cardBorder}`, bgcolor: cardBg },
          },
        }}
      >
        <DialogTitle
          component="div"
          sx={{
            pt: 2.5,
            px: 3,
            pb: 1.5,
            borderBottom: `1px solid ${dividerBorder}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
            <Box
              sx={{
                width: 34,
                height: 34,
                borderRadius: "50%",
                bgcolor: isDark ? "rgba(2, 132, 199, 0.15)" : "#f0f9ff",
                color: isDark ? "#38bdf8" : "#0284c7",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <LinkIcon sx={{ fontSize: 20 }} />
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 700, color: textPrimary, fontSize: "1.0625rem" }}>
                Upload Photos with Links
              </Typography>
              <Typography sx={{ fontSize: "0.75rem", color: textSecondary }}>
                Paste image URLs line by line. Direct bulk import without AI.
              </Typography>
            </Box>
          </Box>
          <Chip
            size="small"
            label="Direct Bulk Import"
            sx={{
              bgcolor: isDark ? "rgba(2, 132, 199, 0.15)" : "#f0f9ff",
              color: isDark ? "#38bdf8" : "#0284c7",
              fontWeight: 600,
              fontSize: "0.725rem",
              border: isDark ? "1px solid rgba(2, 132, 199, 0.3)" : "1px solid #bae6fd",
            }}
          />
        </DialogTitle>

        <DialogContent sx={{ px: 3, py: 2.5, display: "flex", flexDirection: "column", gap: 2 }}>
          {bulkLinksError && (
            <Alert severity="error" sx={{ fontSize: "0.8125rem" }}>
              {bulkLinksError}
            </Alert>
          )}

          <Typography sx={{ fontSize: "0.8125rem", color: textSecondary, lineHeight: 1.6 }}>
            Paste image links in bulk below (one URL per line). Each photo will be directly saved with the title:{" "}
            <strong style={{ color: textPrimary }}>
              {model?.name} nude photo &lt;photo number&gt;
            </strong>
          </Typography>

          <TextField
            multiline
            rows={10}
            fullWidth
            disabled={bulkLinksUploading}
            placeholder={`https://example.com/photos/image_01.jpg\nhttps://example.com/photos/image_02.jpg\nhttps://example.com/photos/image_03.jpg`}
            value={bulkLinksText}
            onChange={(e) => setBulkLinksText(e.target.value)}
            slotProps={{
              input: {
                sx: {
                  borderRadius: 1.5,
                  fontSize: "0.8125rem",
                  fontFamily: "monospace",
                  bgcolor: subcardBg,
                  "& fieldset": { borderColor: cardBorder },
                  "&:hover fieldset": { borderColor: isDark ? "rgba(255,255,255,0.25)" : "#94a3b8" },
                  "&.Mui-focused fieldset": { borderColor: "#0284c7" },
                },
              },
            }}
          />

          {/* Realtime Link Detection and Title Preview */}
          {(() => {
            const raw = bulkLinksText.split(/\r?\n/);
            const valid = raw
              .map((l) => l.trim().replace(/^[,"'<>\s]+|[,"'<>\s]+$/g, ""))
              .filter((l) => l.startsWith("http://") || l.startsWith("https://"));
            const existingCount = (model?.media || []).filter((m: any) => m.type === "photo").length;

            return (
              <Box
                sx={{
                  p: 1.5,
                  borderRadius: 1.5,
                  bgcolor: valid.length > 0 ? (isDark ? "rgba(2, 132, 199, 0.1)" : "#f0f9ff") : subcardBg,
                  border: `1px solid ${valid.length > 0 ? (isDark ? "rgba(2, 132, 199, 0.3)" : "#bae6fd") : cardBorder}`,
                  display: "flex",
                  flexDirection: "column",
                  gap: 0.75,
                }}
              >
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Typography sx={{ fontSize: "0.8125rem", fontWeight: 700, color: textPrimary }}>
                    Detected Links:{" "}
                    <span style={{ color: valid.length > 0 ? (isDark ? "#38bdf8" : "#0284c7") : textSecondary }}>
                      {valid.length} valid URL{valid.length === 1 ? "" : "s"}
                    </span>
                  </Typography>
                  <Typography sx={{ fontSize: "0.75rem", color: textSecondary }}>
                    Existing photos in gallery: {existingCount}
                  </Typography>
                </Box>

                {valid.length > 0 && (
                  <Typography sx={{ fontSize: "0.75rem", color: "#0369a1" }}>
                    <strong>Generated Titles:</strong>{" "}
                    &quot;{model?.name} nude photo {existingCount + 1}&quot;
                    {valid.length > 1 && (
                      <>
                        {" "}to &quot;{model?.name} nude photo {existingCount + valid.length}&quot;
                      </>
                    )}
                  </Typography>
                )}
              </Box>
            );
          })()}
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2, borderTop: `1px solid ${dividerBorder}`, gap: 1 }}>
          <Button
            variant="outlined"
            disabled={bulkLinksUploading}
            onClick={() => {
              setBulkLinksDialogOpen(false);
              setBulkLinksError("");
            }}
            sx={{
              borderRadius: 1,
              borderColor: cardBorder,
              color: textSecondary,
              textTransform: "none",
              fontWeight: 600,
              fontSize: "0.8125rem",
              "&:hover": { borderColor: isDark ? "rgba(255, 255, 255, 0.25)" : "#cbd5e1", bgcolor: isDark ? "rgba(255, 255, 255, 0.08)" : "#f8fafc" },
            }}
          >
            Cancel
          </Button>

          <Button
            variant="contained"
            onClick={handleBulkUploadPhotoLinks}
            disabled={bulkLinksUploading || !bulkLinksText.trim()}
            startIcon={
              bulkLinksUploading ? (
                <CircularProgress size={16} sx={{ color: "#ffffff" }} />
              ) : (
                <LinkIcon sx={{ fontSize: 16 }} />
              )
            }
            sx={{
              borderRadius: 1,
              bgcolor: "#0284c7",
              color: "#ffffff",
              textTransform: "none",
              fontWeight: 600,
              fontSize: "0.8125rem",
              px: 2.5,
              py: 0.85,
              boxShadow: "none",
              "&:hover": { bgcolor: "#0369a1", boxShadow: "none" },
              "&:disabled": { bgcolor: isDark ? "rgba(2, 132, 199, 0.3)" : "#93c5fd", color: "#ffffff" },
            }}
          >
            {bulkLinksUploading
              ? "Uploading Photos…"
              : `Upload ${
                  (() => {
                    const count = bulkLinksText
                      .split(/\r?\n/)
                      .map((l) => l.trim().replace(/^[,"'<>\s]+|[,"'<>\s]+$/g, ""))
                      .filter((l) => l.startsWith("http://") || l.startsWith("https://")).length;
                    return count > 0 ? `${count} Photos` : "Photos";
                  })()
                }`}
          </Button>
        </DialogActions>
      </Dialog>

      {/* 5. AI Crawl — URL Input / Paste Source Dialog */}
      <Dialog
        open={crawlDialogOpen}
        onClose={() => !crawling && setCrawlDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        slotProps={{
          paper: {
            elevation: 4,
            sx: { borderRadius: 1.5, border: `1px solid ${cardBorder}`, bgcolor: cardBg },
          },
        }}
      >
        <DialogTitle
          component="div"
          sx={{
            pt: 2.5,
            px: 3,
            pb: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              {crawlMode === "google_social" ? (
                <TravelExploreIcon sx={{ fontSize: 20, color: "#ea580c" }} />
              ) : crawlTargetType === "photo" ? (
                <CameraIcon sx={{ fontSize: 20, color: "#059669" }} />
              ) : (
                <SmartToyIcon sx={{ fontSize: 20, color: "#7c3aed" }} />
              )}
              <Typography
                variant="h6"
                sx={{
                  fontWeight: 800,
                  color: textPrimary,
                  fontSize: "1.125rem",
                }}
              >
                {crawlMode === "google_social"
                  ? "Google & Social Image Harvester"
                  : crawlTargetType === "photo"
                  ? "AI Image Import"
                  : "AI Media Import"}
              </Typography>
            </Box>
            <Typography
              variant="body2"
              sx={{ color: textSecondary, fontSize: "0.75rem", mt: 0.25 }}
            >
              {crawlMode === "google_social"
                ? "Extract high-resolution photos from Google Images, Instagram, or X.com View Source"
                : crawlTargetType === "photo"
                ? "Extract high-resolution photos & image galleries using AI"
                : "Extract photos & videos from another page using AI"}
            </Typography>
          </Box>
          <IconButton
            size="small"
            onClick={() => setCrawlDialogOpen(false)}
            disabled={crawling}
            sx={{ color: textSecondary }}
          >
            <CloseIcon sx={{ fontSize: 18 }} />
          </IconButton>
        </DialogTitle>

        {/* Mode Tabs */}
        <Box sx={{ px: 3, borderBottom: `1px solid ${dividerBorder}` }}>
          <Tabs
            value={crawlMode}
            onChange={(_, v) => {
              setCrawlMode(v);
              if (v === "google_social") {
                setCrawlTargetType("photo");
              }
              setCrawlError("");
            }}
            sx={{
              minHeight: 36,
              "& .MuiTab-root": {
                minHeight: 36,
                textTransform: "none",
                fontWeight: 600,
                fontSize: "0.8125rem",
                color: "#64748b",
                px: 2,
                py: 0.5,
                "&.Mui-selected": {
                  color: crawlMode === "google_social" ? "#ea580c" : crawlTargetType === "photo" ? "#059669" : "#7c3aed",
                },
              },
              "& .MuiTabs-indicator": {
                bgcolor: crawlMode === "google_social" ? "#ea580c" : crawlTargetType === "photo" ? "#059669" : "#7c3aed",
                height: 2,
              },
            }}
          >
            <Tab
              value="url"
              label="Auto Crawl"
              icon={<LinkIcon sx={{ fontSize: 16 }} />}
              iconPosition="start"
              disabled={crawling}
            />
            <Tab
              value="paste"
              label="Paste Source"
              icon={<ContentPasteIcon sx={{ fontSize: 16 }} />}
              iconPosition="start"
              disabled={crawling}
            />
            <Tab
              value="google_social"
              label="Google & Social Source"
              icon={<TravelExploreIcon sx={{ fontSize: 16 }} />}
              iconPosition="start"
              disabled={crawling}
            />
          </Tabs>
        </Box>

        <DialogContent
          sx={{
            px: 3,
            py: 1.5,
            display: "flex",
            flexDirection: "column",
            gap: 1.5,
          }}
        >
          {/* URL Mode */}
          {crawlMode === "url" && (
            <Box>
              <Typography
                sx={{
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  color: textLabel,
                  mb: 0.75,
                }}
              >
                Source Page URL *
              </Typography>
              <TextField
                fullWidth
                size="small"
                placeholder="https://example.com/model-page"
                value={crawlUrl}
                onChange={(e) => {
                  setCrawlUrl(e.target.value);
                  setCrawlError("");
                }}
                disabled={crawling}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleCrawlExtract();
                }}
                slotProps={{
                  input: {
                    sx: {
                      borderRadius: 1,
                      bgcolor: subcardBg,
                      color: textPrimary,
                      fontSize: "0.875rem",
                      fontFamily: "monospace",
                    },
                  },
                }}
              />
            </Box>
          )}

          {/* Paste Mode */}
          {crawlMode === "paste" && (
            <>
              <Box>
                <Typography
                  sx={{
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    color: textLabel,
                    mb: 0.75,
                  }}
                >
                  Source URL (optional, helps resolve relative links)
                </Typography>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="https://example.com/model-page"
                  value={crawlUrl}
                  onChange={(e) => setCrawlUrl(e.target.value)}
                  disabled={crawling}
                  slotProps={{
                    input: {
                      sx: {
                        borderRadius: 1,
                        bgcolor: subcardBg,
                        color: textPrimary,
                        fontSize: "0.875rem",
                        fontFamily: "monospace",
                      },
                    },
                  }}
                />
              </Box>
              <Box>
                <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 0.75 }}>
                  <Typography
                    sx={{
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      color: textLabel,
                    }}
                  >
                    Page Source HTML *
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: "0.65rem",
                      color: textSecondary,
                      fontFamily: "monospace",
                    }}
                  >
                    {pastedHtml.length.toLocaleString()} chars
                  </Typography>
                </Box>
                <TextField
                  fullWidth
                  multiline
                  rows={8}
                  placeholder={"Right-click the page → View Page Source → Select All → Copy → Paste here"}
                  value={pastedHtml}
                  onChange={(e) => {
                    setPastedHtml(e.target.value);
                    setCrawlError("");
                  }}
                  disabled={crawling}
                  slotProps={{
                    input: {
                      sx: {
                        borderRadius: 1,
                        bgcolor: subcardBg,
                        color: textPrimary,
                        fontSize: "0.75rem",
                        fontFamily: "monospace",
                        lineHeight: 1.5,
                      },
                    },
                  }}
                />
              </Box>
            </>
          )}

          {/* Google & Social Mode */}
          {crawlMode === "google_social" && (
            <>
              <Box
                sx={{
                  p: 1.75,
                  borderRadius: 1.25,
                  bgcolor: isDark ? "rgba(234, 88, 12, 0.08)" : "#fff7ed",
                  border: isDark ? "1px solid rgba(234, 88, 12, 0.25)" : "1px solid #fed7aa",
                }}
              >
                <Typography sx={{ fontSize: "0.8125rem", fontWeight: 700, color: isDark ? "#fb923c" : "#c2410c", mb: 0.5 }}>
                  🌐 Google Images, Instagram & X.com Deep Harvester
                </Typography>
                <Typography sx={{ fontSize: "0.75rem", color: textSecondary, lineHeight: 1.5 }}>
                  1. Open Google Images, Instagram, or X.com in your browser.<br />
                  2. Press <strong>Cmd+Option+U</strong> (Mac) or <strong>Ctrl+U</strong> (Windows) to <em>View Page Source</em>.<br />
                  3. Select All (<strong>Cmd+A</strong>) & Copy (<strong>Cmd+C</strong>), then paste it below.<br />
                  <em>Tip: You can also paste multiple direct image URLs (one per line).</em>
                </Typography>
              </Box>

              <Box>
                <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 0.75 }}>
                  <Typography
                    sx={{
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      color: textLabel,
                    }}
                  >
                    Google / Social View Source HTML or Image URLs *
                  </Typography>
                  {pastedHtml.length > 0 && (
                    <Typography sx={{ fontSize: "0.6875rem", color: textSecondary, fontFamily: "monospace" }}>
                      {pastedHtml.length.toLocaleString()} chars
                    </Typography>
                  )}
                </Box>
                <TextField
                  fullWidth
                  multiline
                  rows={8}
                  placeholder={`Paste full View Page Source from Google Images, Instagram, or X.com here...\n\nExample:\n<!-- Google Images / Instagram / X.com page source -->\nor paste direct image URLs:\nhttps://encrypted-tbn0.gstatic.com/...\nhttps://pbs.twimg.com/...`}
                  value={pastedHtml}
                  onChange={(e) => {
                    setPastedHtml(e.target.value);
                    setCrawlError("");
                  }}
                  disabled={crawling}
                  slotProps={{
                    input: {
                      sx: {
                        borderRadius: 1,
                        bgcolor: subcardBg,
                        color: textPrimary,
                        fontSize: "0.75rem",
                        fontFamily: "monospace",
                        lineHeight: 1.5,
                      },
                    },
                  }}
                />
              </Box>
            </>
          )}

          {crawling && (
            <Box sx={{ mt: 1 }}>
              <LinearProgress
                sx={{
                  borderRadius: 1,
                  bgcolor: isDark ? "rgba(255, 255, 255, 0.08)" : "#f1f5f9",
                  "& .MuiLinearProgress-bar": {
                    bgcolor:
                      crawlMode === "google_social"
                        ? "#ea580c"
                        : crawlTargetType === "photo"
                        ? "#059669"
                        : "#7c3aed",
                  },
                }}
              />
              <Typography
                sx={{
                  fontSize: "0.75rem",
                  color:
                    crawlMode === "google_social"
                      ? "#ea580c"
                      : crawlTargetType === "photo"
                      ? "#059669"
                      : "#7c3aed",
                  mt: 0.75,
                  fontWeight: 600,
                }}
              >
                {crawlMode === "google_social"
                  ? "Extracting Google & Social high-res photos with AI…"
                  : crawlTargetType === "photo"
                  ? crawlMode === "paste"
                    ? "Extracting high-resolution photos from pasted HTML with AI…"
                    : "Crawling page & extracting photos with AI…"
                  : crawlMode === "paste"
                    ? "Extracting media from pasted HTML with AI…"
                    : "Crawling page & extracting media with AI…"}
              </Typography>
            </Box>
          )}

          {crawlError && (
            <Typography
              sx={{
                fontSize: "0.8125rem",
                color: isDark ? "#fca5a5" : "#dc2626",
                bgcolor: isDark ? "rgba(239, 68, 68, 0.15)" : "#fef2f2",
                border: isDark ? "1px solid rgba(239, 68, 68, 0.3)" : "1px solid #fecaca",
                borderRadius: 1,
                px: 1.5,
                py: 1,
              }}
            >
              {crawlError}
            </Typography>
          )}

          <Box
            sx={{
              bgcolor: subcardBg,
              borderRadius: 1,
              px: 1.5,
              py: 1,
              border: `1px solid ${cardBorder}`,
            }}
          >
            <Typography
              sx={{ fontSize: "0.7rem", color: textSecondary, lineHeight: 1.5 }}
            >
              {crawlMode === "google_social"
                ? `Our deep harvester unpacks Google's AF_initDataCallback arrays, encrypted-tbn0 CDN links, Twitter/X pbs.twimg.com original camera resolutions, and Instagram CDN images. AI will curate clean titles for ${model?.name || 'this model'} and remove UI graphics.`
                : crawlTargetType === "photo"
                ? crawlMode === "paste"
                  ? "Paste the full page source HTML of any image gallery, album, or webpage. The AI will extract all high-resolution photos and clean titles for your media sets."
                  : "Enter any page URL containing photos, albums, or galleries. The AI will crawl the page and extract all high-res photos and image links with clean titles."
                : crawlMode === "paste"
                  ? "If auto-crawl gets blocked (403), use this mode: open the page in your browser → right-click → View Page Source → copy everything → paste above. The AI will extract all media from it."
                  : "The AI will crawl the page, extract all photos and videos with their titles and thumbnail links, and present a preview for you to review before importing."}
            </Typography>
          </Box>
        </DialogContent>

        <DialogActions
          sx={{
            px: 3,
            py: 2,
            borderTop: `1px solid ${dividerBorder}`,
            gap: 1,
          }}
        >
          <Button
            variant="outlined"
            onClick={() => setCrawlDialogOpen(false)}
            disabled={crawling}
            sx={{
              borderRadius: 1,
              borderColor: cardBorder,
              color: textSecondary,
              textTransform: "none",
              fontWeight: 600,
              fontSize: "0.8125rem",
              "&:hover": { borderColor: isDark ? "rgba(255, 255, 255, 0.2)" : "#cbd5e1", bgcolor: subcardBg },
            }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleCrawlExtract}
            disabled={
              crawling ||
              (crawlMode === "url" && !crawlUrl.trim()) ||
              (crawlMode === "paste" && pastedHtml.trim().length < 100) ||
              (crawlMode === "google_social" && pastedHtml.trim().length < 30)
            }
            startIcon={
              crawling ? (
                <CircularProgress size={16} color="inherit" />
              ) : crawlMode === "google_social" ? (
                <TravelExploreIcon sx={{ fontSize: 16 }} />
              ) : crawlTargetType === "photo" ? (
                <CameraIcon sx={{ fontSize: 16 }} />
              ) : (
                <SmartToyIcon sx={{ fontSize: 16 }} />
              )
            }
            sx={{
              borderRadius: 1,
              bgcolor:
                crawlMode === "google_social"
                  ? "#ea580c"
                  : crawlTargetType === "photo"
                  ? "#059669"
                  : "#7c3aed",
              color: "#ffffff",
              textTransform: "none",
              fontWeight: 600,
              fontSize: "0.8125rem",
              boxShadow: "none",
              "&:hover": {
                bgcolor:
                  crawlMode === "google_social"
                    ? "#c2410c"
                    : crawlTargetType === "photo"
                    ? "#047857"
                    : "#6d28d9",
                boxShadow: "none",
              },
              "&.Mui-disabled": {
                bgcolor:
                  crawlMode === "google_social"
                    ? isDark
                      ? "rgba(234, 88, 12, 0.3)"
                      : "#fed7aa"
                    : crawlTargetType === "photo"
                    ? isDark
                      ? "rgba(5, 150, 105, 0.3)"
                      : "#a7f3d0"
                    : isDark
                    ? "rgba(124, 58, 237, 0.3)"
                    : "#c4b5fd",
                color: isDark ? "#64748b" : "#ffffff",
              },
            }}
          >
            {crawling
              ? crawlTargetType === "photo"
                ? "Extracting Images…"
                : "Extracting…"
              : crawlMode === "google_social"
              ? "Extract Google & Social Photos"
              : crawlTargetType === "photo"
              ? crawlMode === "paste"
                ? "Extract Images from Source"
                : "Crawl & Extract Images"
              : crawlMode === "paste"
              ? "Extract from Source"
              : "Crawl & Extract"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* 6. AI Crawl — Preview & Import Dialog */}
      <Dialog
        open={crawlPreviewOpen}
        onClose={() => !importingCrawled && setCrawlPreviewOpen(false)}
        maxWidth="lg"
        fullWidth
        slotProps={{
          paper: {
            elevation: 4,
            sx: {
              borderRadius: 1.5,
              bgcolor: cardBg,
              border: `1px solid ${cardBorder}`,
              maxHeight: "90vh",
            },
          },
        }}
      >
        <DialogTitle
          component="div"
          sx={{
            pt: 2.5,
            px: 3,
            pb: 1.5,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: `1px solid ${dividerBorder}`,
          }}
        >
          <Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              {crawlTargetType === "photo" ? (
                <CameraIcon sx={{ fontSize: 20, color: "#059669" }} />
              ) : (
                <SmartToyIcon sx={{ fontSize: 20, color: "#7c3aed" }} />
              )}
              <Typography
                variant="h6"
                sx={{
                  fontWeight: 800,
                  color: textPrimary,
                  fontSize: "1.125rem",
                }}
              >
                {crawlTargetType === "photo"
                  ? "Extracted Images Preview"
                  : "Extracted Media Preview"}
              </Typography>
              <Chip
                label={`${crawledItems.filter((i) => i.selected).length} / ${crawledItems.length} selected`}
                size="small"
                sx={{
                  height: 22,
                  fontSize: "0.7rem",
                  fontWeight: 700,
                  borderRadius: 1,
                  bgcolor: isDark ? "rgba(124, 58, 237, 0.2)" : "#f5f3ff",
                  color: isDark ? "#c4b5fd" : "#7c3aed",
                  border: isDark ? "1px solid rgba(124, 58, 237, 0.4)" : "1px solid #ddd6fe",
                }}
              />
            </Box>
            <Typography
              variant="body2"
              sx={{
                color: textSecondary,
                fontSize: "0.75rem",
                mt: 0.25,
                fontFamily: "monospace",
              }}
            >
              Source: {crawlUrl}
            </Typography>
          </Box>
          <IconButton
            size="small"
            onClick={() => setCrawlPreviewOpen(false)}
            disabled={importingCrawled}
            sx={{ color: textSecondary }}
          >
            <CloseIcon sx={{ fontSize: 18 }} />
          </IconButton>
        </DialogTitle>

        <Box
          sx={{
            px: 3,
            py: 1,
            display: "flex",
            alignItems: "center",
            gap: 1,
            borderBottom: `1px solid ${dividerBorder}`,
            bgcolor: subcardBg,
          }}
        >
          <Button
            size="small"
            onClick={() => handleSelectAllCrawled(true)}
            sx={{
              textTransform: "none",
              fontSize: "0.75rem",
              fontWeight: 600,
              color: textLabel,
              minWidth: "auto",
              px: 1,
            }}
          >
            Select All
          </Button>
          <Divider orientation="vertical" flexItem sx={{ borderColor: dividerBorder }} />
          <Button
            size="small"
            onClick={() => handleSelectAllCrawled(false)}
            sx={{
              textTransform: "none",
              fontSize: "0.75rem",
              fontWeight: 600,
              color: textLabel,
              minWidth: "auto",
              px: 1,
            }}
          >
            Deselect All
          </Button>
          <Divider orientation="vertical" flexItem sx={{ borderColor: dividerBorder }} />
          <Typography sx={{ fontSize: "0.7rem", color: textSecondary }}>
            {crawledItems.filter((i) => i.type === "photo").length} photos ·{" "}
            {crawledItems.filter((i) => i.type === "video").length} videos
          </Typography>
          <Box sx={{ flex: 1 }} />
          <Button
            size="small"
            variant="outlined"
            onClick={handleUploadAllCrawledToDb}
            disabled={
              uploadingAllToDb ||
              importingCrawled ||
              crawledItems.filter((i) => i.selected).length === 0
            }
            startIcon={
              uploadingAllToDb ? (
                <CircularProgress size={12} color="inherit" />
              ) : (
                <CloudSyncIcon sx={{ fontSize: 14 }} />
              )
            }
            sx={{
              textTransform: "none",
              fontSize: "0.725rem",
              fontWeight: 700,
              color: isDark ? "#6ee7b7" : "#059669",
              borderColor: isDark ? "rgba(16, 185, 129, 0.4)" : "#a7f3d0",
              bgcolor: isDark ? "rgba(16, 185, 129, 0.15)" : "#ecfdf5",
              py: 0.4,
              px: 1.25,
              borderRadius: 1,
              "&:hover": {
                bgcolor: isDark ? "rgba(16, 185, 129, 0.25)" : "#d1fae5",
                borderColor: isDark ? "rgba(16, 185, 129, 0.6)" : "#6ee7b7",
                color: isDark ? "#a7f3d0" : "#047857",
              },
            }}
          >
            {uploadingAllToDb
              ? `Uploading Selected (${uploadAllProgress.current}/${uploadAllProgress.total})…`
              : `Upload Selected to DB (${crawledItems.filter((i) => i.selected).length})`}
          </Button>
        </Box>

        {uploadingAllToDb && (
          <Box sx={{ px: 3, pt: 1.5 }}>
            <LinearProgress
              variant="determinate"
              value={
                uploadAllProgress.total > 0
                  ? Math.round(
                      (uploadAllProgress.current / uploadAllProgress.total) * 100
                    )
                  : 0
              }
              sx={{
                borderRadius: 1,
                height: 5,
                bgcolor: isDark ? "rgba(255, 255, 255, 0.08)" : "#f1f5f9",
                "& .MuiLinearProgress-bar": {
                  bgcolor: "#059669",
                  borderRadius: 1,
                },
              }}
            />
            <Typography
              sx={{
                fontSize: "0.725rem",
                color: "#059669",
                mt: 0.5,
                fontWeight: 600,
              }}
            >
              Downloading and uploading selected photos/thumbnails to database storage… (
              {uploadAllProgress.current} of {uploadAllProgress.total})
            </Typography>
          </Box>
        )}

        {importingCrawled && (
          <Box sx={{ px: 3, pt: 1.5 }}>
            <LinearProgress
              variant="determinate"
              value={importProgress}
              sx={{
                borderRadius: 1,
                height: 6,
                bgcolor: isDark ? "rgba(255, 255, 255, 0.08)" : "#f1f5f9",
                "& .MuiLinearProgress-bar": {
                  bgcolor: "#7c3aed",
                  borderRadius: 1,
                },
              }}
            />
            <Typography
              sx={{
                fontSize: "0.75rem",
                color: "#7c3aed",
                mt: 0.5,
                fontWeight: 600,
              }}
            >
              Importing… {importProgress}%
            </Typography>
          </Box>
        )}

        <DialogContent
          sx={{
            px: 3,
            py: 2,
            overflowY: "auto",
            bgcolor: cardBg,
          }}
        >
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2, 1fr)",
                md: "repeat(3, 1fr)",
              },
              gap: 2,
            }}
          >
            {crawledItems.map((item, idx) => (
              <Card
                key={idx}
                elevation={0}
                sx={{
                  border: item.selected
                    ? "2px solid #7c3aed"
                    : `1px solid ${cardBorder}`,
                  borderRadius: 1.5,
                  bgcolor: item.selected
                    ? (isDark ? "rgba(124, 58, 237, 0.15)" : "#faf5ff")
                    : cardBg,
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                  "&:hover": {
                    borderColor: item.selected ? "#6d28d9" : (isDark ? "rgba(255, 255, 255, 0.2)" : "#cbd5e1"),
                    boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
                  },
                  opacity: importingCrawled ? 0.7 : 1,
                  pointerEvents: importingCrawled ? "none" : "auto",
                }}
                onClick={() => handleToggleCrawledItem(idx)}
              >
                {/* Thumbnail / Preview */}
                <Box
                  sx={{
                    position: "relative",
                    width: "100%",
                    pt: "56.25%",
                    bgcolor: isDark ? "#090d16" : "#f1f5f9",
                    borderBottom: `1px solid ${cardBorder}`,
                    overflow: "hidden",
                  }}
                >
                  {(item.type === "video" && item.thumbnail) ||
                  item.type === "photo" ? (
                    <Box
                      component="img"
                      src={
                        item.type === "video" ? item.thumbnail : item.url
                      }
                      alt={item.title || ""}
                      sx={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                      }}
                      onError={(e: any) => {
                        e.target.style.display = "none";
                      }}
                    />
                  ) : (
                    <Box
                      sx={{
                        position: "absolute",
                        top: "50%",
                        left: "50%",
                        transform: "translate(-50%, -50%)",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 0.5,
                      }}
                    >
                      <VideoLibraryIcon
                        sx={{ fontSize: 28, color: textSecondary }}
                      />
                      <Typography
                        sx={{ fontSize: "0.65rem", color: textSecondary }}
                      >
                        No thumbnail
                      </Typography>
                    </Box>
                  )}

                  {/* Type badge - clickable with tooltip to toggle type */}
                  <Tooltip title="Click to toggle between PHOTO and VIDEO" arrow>
                    <Chip
                      label={item.type === "video" ? "VIDEO" : "PHOTO"}
                      size="small"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleItemType(idx);
                      }}
                      sx={{
                        position: "absolute",
                        top: 8,
                        left: 8,
                        height: 20,
                        fontSize: "0.6rem",
                        fontWeight: 800,
                        letterSpacing: "0.05em",
                        borderRadius: 0.75,
                        cursor: "pointer",
                        boxShadow: "0 1px 3px rgba(0,0,0,0.25)",
                        bgcolor:
                          item.type === "video"
                            ? "rgba(124, 58, 237, 0.95)"
                            : "rgba(5, 150, 105, 0.95)",
                        color: "#ffffff",
                        "&:hover": {
                          transform: "scale(1.05)",
                          bgcolor:
                            item.type === "video" ? "#6d28d9" : "#047857",
                        },
                      }}
                    />
                  </Tooltip>

                  {/* Selection checkbox */}
                  <Checkbox
                    checked={item.selected}
                    size="small"
                    onClick={(e) => e.stopPropagation()}
                    onChange={() => handleToggleCrawledItem(idx)}
                    sx={{
                      position: "absolute",
                      top: 4,
                      right: 4,
                      bgcolor: isDark ? "rgba(15, 20, 34, 0.85)" : "rgba(255,255,255,0.85)",
                      borderRadius: 0.75,
                      p: 0.25,
                      color: "#7c3aed",
                      "&.Mui-checked": { color: "#7c3aed" },
                    }}
                  />
                </Box>

                <CardContent sx={{ p: 1.5, "&:last-child": { pb: 1.5 } }}>
                  <Typography
                    sx={{
                      fontSize: "0.8125rem",
                      fontWeight: 600,
                      color: textPrimary,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {item.title || "Untitled"}
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: "0.65rem",
                      color: textSecondary,
                      fontFamily: "monospace",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      mt: 0.25,
                    }}
                  >
                    {item.url}
                  </Typography>
                  {item.type === "video" && item.thumbnail && (
                    <Typography
                      sx={{
                        fontSize: "0.6rem",
                        color: "#a78bfa",
                        fontFamily: "monospace",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        mt: 0.25,
                      }}
                    >
                      Thumb: {item.thumbnail}
                    </Typography>
                  )}
                  {item.keywords && (
                    <Box
                      sx={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 0.5,
                        mt: 0.75,
                      }}
                    >
                      {item.keywords
                        .split(",")
                        .slice(0, 3)
                        .map((kw, kIdx) => (
                          <Chip
                            key={kIdx}
                            label={kw.trim()}
                            size="small"
                            sx={{
                              height: 18,
                              fontSize: "0.575rem",
                              bgcolor: subcardBg,
                              color: textLabel,
                              border: `1px solid ${cardBorder}`,
                              borderRadius: 0.5,
                            }}
                          />
                        ))}
                    </Box>
                  )}

                  {/* Upload to DB Action Button */}
                  <Box
                    sx={{
                      mt: 1.25,
                      pt: 1,
                      borderTop: `1px solid ${dividerBorder}`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    {((item.type === "video" && item.thumbnail?.includes("supabase.co")) ||
                      (item.type === "photo" && item.url?.includes("supabase.co"))) ? (
                      <Chip
                        icon={<CheckCircleIcon sx={{ fontSize: "14px !important", color: "#059669 !important" }} />}
                        label="Saved in DB"
                        size="small"
                        sx={{
                          height: 22,
                          fontSize: "0.65rem",
                          fontWeight: 700,
                          bgcolor: isDark ? "rgba(16, 185, 129, 0.15)" : "#ecfdf5",
                          color: isDark ? "#6ee7b7" : "#059669",
                          border: isDark ? "1px solid rgba(16, 185, 129, 0.4)" : "1px solid #a7f3d0",
                        }}
                      />
                    ) : (
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleUploadCrawledItemToDb(idx);
                        }}
                        disabled={
                          uploadingToDbIndices.includes(idx) ||
                          uploadingAllToDb ||
                          importingCrawled
                        }
                        startIcon={
                          uploadingToDbIndices.includes(idx) ? (
                            <CircularProgress size={12} color="inherit" />
                          ) : (
                            <StorageIcon sx={{ fontSize: 13 }} />
                          )
                        }
                        sx={{
                          textTransform: "none",
                          fontSize: "0.675rem",
                          fontWeight: 700,
                          py: 0.25,
                          px: 1,
                          height: 24,
                          color: isDark ? "#c4b5fd" : "#7c3aed",
                          borderColor: isDark ? "rgba(124, 58, 237, 0.4)" : "#ddd6fe",
                          bgcolor: isDark ? "rgba(124, 58, 237, 0.15)" : "#f5f3ff",
                          borderRadius: 0.75,
                          "&:hover": {
                            bgcolor: isDark ? "rgba(124, 58, 237, 0.25)" : "#ede9fe",
                            borderColor: isDark ? "rgba(124, 58, 237, 0.6)" : "#c4b5fd",
                            color: isDark ? "#ddd6fe" : "#6d28d9",
                          },
                        }}
                      >
                        {uploadingToDbIndices.includes(idx)
                          ? "Uploading to DB…"
                          : "Upload to DB"}
                      </Button>
                    )}

                    <Typography sx={{ fontSize: "0.6rem", color: textSecondary }}>
                      {item.type === "video" ? "Thumbnail" : "Photo"}
                    </Typography>
                  </Box>
                </CardContent>
              </Card>
            ))}
          </Box>

          {crawledItems.length === 0 && (
            <Box sx={{ py: 6, textAlign: "center" }}>
              <Typography
                sx={{ fontSize: "0.875rem", color: textSecondary }}
              >
                No items extracted
              </Typography>
            </Box>
          )}
        </DialogContent>

        <DialogActions
          sx={{
            px: 3,
            py: 2,
            borderTop: `1px solid ${dividerBorder}`,
            gap: 1,
            justifyContent: "space-between",
          }}
        >
          <Button
            variant="outlined"
            size="small"
            onClick={() => {
              setCrawlPreviewOpen(false);
              setCrawlDialogOpen(true);
            }}
            disabled={importingCrawled}
            startIcon={
              crawlTargetType === "photo" ? (
                <CameraIcon sx={{ fontSize: 16 }} />
              ) : (
                <SmartToyIcon sx={{ fontSize: 16 }} />
              )
            }
            sx={{
              borderRadius: 1,
              borderColor: cardBorder,
              color: textSecondary,
              textTransform: "none",
              fontWeight: 600,
              fontSize: "0.8125rem",
              "&:hover": { borderColor: isDark ? "rgba(255, 255, 255, 0.2)" : "#cbd5e1", bgcolor: subcardBg },
            }}
          >
            {crawlTargetType === "photo"
              ? "Import Different Image URL"
              : "Crawl Different URL"}
          </Button>
          <Box sx={{ display: "flex", gap: 1 }}>
            <Button
              variant="outlined"
              onClick={() => setCrawlPreviewOpen(false)}
              disabled={importingCrawled}
              sx={{
                borderRadius: 1,
                borderColor: cardBorder,
                color: textSecondary,
                textTransform: "none",
                fontWeight: 600,
                fontSize: "0.8125rem",
                "&:hover": { borderColor: isDark ? "rgba(255, 255, 255, 0.2)" : "#cbd5e1", bgcolor: subcardBg },
              }}
            >
              Cancel
            </Button>
            <Button
              variant="contained"
              onClick={handleImportCrawled}
              disabled={
                importingCrawled ||
                crawledItems.filter((i) => i.selected).length === 0
              }
              startIcon={
                importingCrawled ? (
                  <CircularProgress size={16} color="inherit" />
                ) : (
                  <PlaylistAddIcon sx={{ fontSize: 16 }} />
                )
              }
              sx={{
                borderRadius: 1,
                bgcolor: crawlTargetType === "photo" ? "#059669" : "#7c3aed",
                color: "#ffffff",
                textTransform: "none",
                fontWeight: 600,
                fontSize: "0.8125rem",
                boxShadow: "none",
                "&:hover": {
                  bgcolor: crawlTargetType === "photo" ? "#047857" : "#6d28d9",
                  boxShadow: "none",
                },
                "&.Mui-disabled": {
                  bgcolor: crawlTargetType === "photo" ? (isDark ? "rgba(5, 150, 105, 0.3)" : "#a7f3d0") : (isDark ? "rgba(124, 58, 237, 0.3)" : "#c4b5fd"),
                  color: isDark ? "#64748b" : "#ffffff",
                },
              }}
            >
              {importingCrawled
                ? `Importing (${importProgress}%)…`
                : crawlTargetType === "photo"
                  ? `Import ${crawledItems.filter((i) => i.selected).length} Photos`
                  : `Import ${crawledItems.filter((i) => i.selected).length} Items`}
            </Button>
          </Box>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
