import { useQuery } from "@tanstack/react-query";
import {
  getEvents,
  getGallery,
  getNews,
  getNewsPost,
  getProject,
  getProjects,
  getSpotlights,
  getStats,
} from "@/server/public.functions";

export function useProjects(opts?: { featured?: boolean; limit?: number }) {
  return useQuery({
    queryKey: ["projects", opts],
    queryFn: () => getProjects({ data: { featured: opts?.featured, limit: opts?.limit } }),
  });
}

export function useProject(slug: string) {
  return useQuery({
    queryKey: ["project", slug],
    queryFn: () => getProject({ data: { slug } }),
  });
}

export function useEvents(limit?: number) {
  return useQuery({
    queryKey: ["events", limit],
    queryFn: () => getEvents({ data: { limit } }),
  });
}

export function useNews(limit?: number) {
  return useQuery({
    queryKey: ["news", limit],
    queryFn: () => getNews({ data: { limit } }),
  });
}

export function useNewsPost(slug: string) {
  return useQuery({
    queryKey: ["news-post", slug],
    queryFn: () => getNewsPost({ data: { slug } }),
  });
}

export function useStats() {
  return useQuery({
    queryKey: ["impact-stats"],
    queryFn: () => getStats(),
  });
}

export function useSpotlights() {
  return useQuery({
    queryKey: ["spotlights"],
    queryFn: () => getSpotlights(),
  });
}

export function useGallery() {
  return useQuery({
    queryKey: ["gallery"],
    queryFn: () => getGallery(),
  });
}
