import { ApiClient } from '../api/apiClient';
import {
  DashboardMetrics,
  LeaderboardUser,
  SalesReportRow,
  MessageThread,
  Message,
  AppSettings,
  Contact,
  LiveRubikOverview,
  AnalyticsSummary,
  ClientSession,
} from '../../domain/entities';

export class ApiDashboardRepository {
  async getMetrics(): Promise<DashboardMetrics> {
    return ApiClient.get<DashboardMetrics>('/dashboard');
  }
}

export class ApiLeaderboardRepository {
  async getLeaderboard(): Promise<LeaderboardUser[]> {
    return ApiClient.get<LeaderboardUser[]>('/leaderboard');
  }
}

export class ApiSalesReportRepository {
  async getReports(): Promise<SalesReportRow[]> {
    return ApiClient.get<SalesReportRow[]>('/reports');
  }
}

export class ApiMessageRepository {
  async getThreads(): Promise<MessageThread[]> {
    const data = await ApiClient.get<MessageThread[]>('/messages');
    return Array.isArray(data) ? data : [];
  }
  async getMessages(threadId: string): Promise<Message[]> {
    const res = await ApiClient.get<any>(`/messages/${threadId}`);
    return res?.messages || [];
  }
  async sendMessage(threadId: string, content: string): Promise<MessageThread> {
    return ApiClient.post<MessageThread>(`/messages/${threadId}`, { content });
  }
  async deleteThread(threadId: string): Promise<{ success: boolean }> {
    return ApiClient.delete<{ success: boolean }>(`/messages/${threadId}`);
  }
}

export class ApiSettingsRepository {
  async getSettings(): Promise<AppSettings> {
    return ApiClient.get<AppSettings>('/settings');
  }
  async updateSettings(settings: AppSettings): Promise<AppSettings> {
    return ApiClient.put<AppSettings>('/settings', settings);
  }
}

export class ApiContactRepository {
  async getContacts(): Promise<Contact[]> {
    return ApiClient.get<Contact[]>('/contacts');
  }
  async updateStatus(id: string, status: 'unread' | 'read' | 'replied'): Promise<Contact> {
    return ApiClient.patch<Contact>(`/contacts/${id}/status`, { status });
  }
  async deleteContact(id: string): Promise<{ success: boolean }> {
    return ApiClient.delete<{ success: boolean }>(`/contacts/${id}`);
  }
}

export class ApiLiveRubikRepository {
  async getOverview(): Promise<LiveRubikOverview> {
    return ApiClient.get<LiveRubikOverview>('/live-rubik/submissions');
  }
  async getImage(id: string): Promise<Blob> {
    return ApiClient.getBlob(`/live-rubik/submissions/${id}/image`);
  }
  async deleteSubmission(id: string): Promise<{ success: boolean }> {
    return ApiClient.delete<{ success: boolean }>(`/live-rubik/submissions/${id}`);
  }
  async deleteSolve(id: string): Promise<{ success: boolean }> {
    return ApiClient.delete<{ success: boolean }>(`/live-rubik/solves/${id}`);
  }
  async deleteCube(id: string): Promise<{ success: boolean }> {
    return ApiClient.delete<{ success: boolean }>(`/live-rubik/cubes/${id}`);
  }
}

export class ApiAnalyticsRepository {
  async getSummary(): Promise<AnalyticsSummary> {
    return ApiClient.get<AnalyticsSummary>('/analytics/summary');
  }
  async getOnlineUsers(windowSeconds = 90): Promise<ClientSession[]> {
    return ApiClient.get<ClientSession[]>(`/analytics/online-users?window=${windowSeconds}`);
  }
}

