export type Photo = {
  id: string;
  takenAt: string;
  createdAt: string;
  /** true ならタイムラプスの対象外 */
  excluded: boolean;
  imageUrl: string;
  /** アルバム一覧のグリッド表示用(小さく低品質) */
  thumbnailUrl: string;
};

export type Video = {
  id: string;
  fromTakenAt: string;
  toTakenAt: string;
  photoCount: number;
  createdAt: string;
  videoUrl: string;
};

export type Status = {
  photoCount: number;
  newPhotosSinceLastVideo: number;
};

export class ApiError extends Error {
  constructor(
    message: string,
    public status?: number,
    /** Cloudflare Access のログインが必要な可能性が高い失敗 */
    public authLikely = false,
    /** デバッグ用の詳細情報(ステータス・Content-Type・レスポンス本文の先頭など) */
    public detail?: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, init);
  } catch (e) {
    // Cloudflare Access のセッションがないと別ドメインのログインページへ
    // リダイレクトされ、fetch はクロスオリジンで失敗する
    const name = e instanceof Error ? e.name : typeof e;
    const msg = e instanceof Error ? e.message : String(e);
    throw new ApiError(
      "通信に失敗しました。ログインが必要かもしれません",
      undefined,
      true,
      `fetch failed: ${name}: ${msg}\npath: ${path}`,
    );
  }
  const contentType = res.headers.get("Content-Type") ?? "";
  if (!contentType.includes("application/json")) {
    // Access のログイン HTML が返ってきたケース
    const text = await res.text().catch(() => "(本文を取得できませんでした)");
    throw new ApiError(
      "ログインセッションが切れています",
      res.status,
      true,
      `status: ${res.status} ${res.statusText}\ncontent-type: ${contentType || "(なし)"}\npath: ${path}\nbody:\n${text.slice(0, 1000)}`,
    );
  }
  const body = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new ApiError(
      body.error ?? `エラー (${res.status})`,
      res.status,
      false,
      `status: ${res.status} ${res.statusText}\npath: ${path}\nbody: ${JSON.stringify(body)}`,
    );
  }
  return body;
}

export const api = {
  async listPhotos(): Promise<Photo[]> {
    const { photos } = await request<{ photos: Photo[] }>("/api/photos");
    return photos;
  },

  async uploadPhoto(
    image: Blob,
    thumbnail: Blob,
    takenAt: string,
  ): Promise<void> {
    const form = new FormData();
    form.append("file", image, "photo.jpg");
    form.append("thumbnail", thumbnail, "thumbnail.jpg");
    form.append("takenAt", takenAt);
    await request("/api/photos", { method: "POST", body: form });
  },

  async deletePhoto(id: string): Promise<void> {
    await request(`/api/photos/${id}`, { method: "DELETE" });
  },

  async setPhotoExcluded(id: string, excluded: boolean): Promise<void> {
    await request(`/api/photos/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ excluded }),
    });
  },

  async listVideos(): Promise<Video[]> {
    const { videos } = await request<{ videos: Video[] }>("/api/videos");
    return videos;
  },

  async uploadVideo(
    video: Blob,
    meta: { fromTakenAt: string; toTakenAt: string; photoCount: number },
  ): Promise<void> {
    const form = new FormData();
    form.append("file", video, "timelapse.mp4");
    form.append("fromTakenAt", meta.fromTakenAt);
    form.append("toTakenAt", meta.toTakenAt);
    form.append("photoCount", String(meta.photoCount));
    await request("/api/videos", { method: "POST", body: form });
  },

  async deleteVideo(id: string): Promise<void> {
    await request(`/api/videos/${id}`, { method: "DELETE" });
  },

  async status(): Promise<Status> {
    return request<Status>("/api/status");
  },
};
