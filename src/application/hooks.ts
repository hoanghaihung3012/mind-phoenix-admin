import { useState, useEffect, useCallback } from 'react';
import {
  DashboardMetrics,
  Order,
  Product,
  LeaderboardUser,
  SalesReportRow,
  MessageThread,
  Message,
  AppSettings,
  Contact,
  LiveRubikOverview,
  AnalyticsSummary,
} from '../domain/entities';
import {
  ApiDashboardRepository,
  ApiOrderRepository,
  ApiProductRepository,
  ApiLeaderboardRepository,
  ApiSalesReportRepository,
  ApiMessageRepository,
  ApiSettingsRepository,
  ApiContactRepository,
  ApiLiveRubikRepository,
  ApiAnalyticsRepository,
} from '../infrastructure/repositories/ApiRepositories';

const dashboardRepo = new ApiDashboardRepository();
const orderRepo = new ApiOrderRepository();
const productRepo = new ApiProductRepository();
const leaderboardRepo = new ApiLeaderboardRepository();
const salesReportRepo = new ApiSalesReportRepository();
const messageRepo = new ApiMessageRepository();
const settingsRepo = new ApiSettingsRepository();
const contactRepo = new ApiContactRepository();
const liveRubikRepo = new ApiLiveRubikRepository();
const analyticsRepo = new ApiAnalyticsRepository();

export function useDashboard() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMetrics = useCallback(async () => {
    try {
      setLoading(true);
      const data = await dashboardRepo.getMetrics();
      setMetrics(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load dashboard metrics');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMetrics();
  }, [fetchMetrics]);

  return { metrics, loading, error, refetch: fetchMetrics };
}

export function useOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const data = await orderRepo.getOrders();
      setOrders(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const addOrder = async (order: Partial<Order>) => {
    const created = await orderRepo.createOrder(order);
    setOrders(prev => [created, ...prev]);
    return created;
  };

  return { orders, loading, error, addOrder, refetch: fetchOrders };
}

export function useProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      const data = await productRepo.getProducts();
      setProducts(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load products');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const addProduct = async (product: Partial<Product>) => {
    const created = await productRepo.createProduct(product);
    setProducts(prev => [created, ...prev]);
    return created;
  };

  return { products, loading, error, addProduct, refetch: fetchProducts };
}

export function useLeaderboard() {
  const [leaderboard, setLeaderboard] = useState<LeaderboardUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    leaderboardRepo.getLeaderboard()
      .then(setLeaderboard)
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return { leaderboard, loading, error };
}

export function useSalesReport() {
  const [reports, setReports] = useState<SalesReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    salesReportRepo.getReports()
      .then(setReports)
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return { reports, loading, error };
}

export function useMessages() {
  const [threads, setThreads] = useState<MessageThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string>('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchThreads = useCallback(async () => {
    try {
      const data = await messageRepo.getThreads();
      setThreads(data);
      if (data.length > 0 && !activeThreadId) {
        setActiveThreadId(data[0].id);
      }
    } catch {
      // Ignored
    } finally {
      setLoading(false);
    }
  }, [activeThreadId]);

  const fetchMessages = useCallback(async (threadId: string) => {
    if (!threadId) return;
    try {
      const list = await messageRepo.getMessages(threadId);
      setMessages(list);
    } catch {
      // Ignored
    }
  }, []);

  // Initial load
  useEffect(() => {
    fetchThreads();
  }, [fetchThreads]);

  // Load messages when activeThreadId changes
  useEffect(() => {
    if (activeThreadId) {
      fetchMessages(activeThreadId);
    }
  }, [activeThreadId, fetchMessages]);

  // Poll for new messages every 4s
  useEffect(() => {
    const timer = setInterval(() => {
      fetchThreads();
      if (activeThreadId) {
        fetchMessages(activeThreadId);
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [fetchThreads, fetchMessages, activeThreadId]);

  const sendMessage = async (content: string) => {
    if (!activeThreadId || !content.trim()) return;
    try {
      const updated = await messageRepo.sendMessage(activeThreadId, content.trim());
      if (updated?.messages) {
        setMessages(updated.messages);
      }
      fetchThreads();
    } catch (err: any) {
      console.warn('Failed to send message:', err.message);
    }
  };

  const deleteThread = async (id: string) => {
    await messageRepo.deleteThread(id);
    setThreads(prev => prev.filter(t => t.id !== id));
    if (activeThreadId === id) {
      setActiveThreadId('');
      setMessages([]);
    }
  };

  return {
    threads,
    activeThreadId,
    setActiveThreadId,
    messages,
    loading,
    sendMessage,
    deleteThread,
    refetch: fetchThreads,
  };
}

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    settingsRepo.getSettings()
      .then(setSettings)
      .finally(() => setLoading(false));
  }, []);

  const updateSettings = async (newSettings: AppSettings) => {
    const updated = await settingsRepo.updateSettings(newSettings);
    setSettings(updated);
    return updated;
  };

  return { settings, loading, updateSettings };
}

export function useContacts() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchContacts = useCallback(async () => {
    try {
      setLoading(true);
      const data = await contactRepo.getContacts();
      setContacts(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load contacts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  const updateStatus = async (id: string, status: 'unread' | 'read' | 'replied') => {
    const updated = await contactRepo.updateStatus(id, status);
    setContacts(prev => prev.map(c => (c.id === id ? updated : c)));
    return updated;
  };

  const deleteContact = async (id: string) => {
    await contactRepo.deleteContact(id);
    setContacts(prev => prev.filter(c => c.id !== id));
  };

  return { contacts, loading, error, refetch: fetchContacts, updateStatus, deleteContact };
}

const loadLiveRubikImage = (id: string) => liveRubikRepo.getImage(id);

export function useLiveRubik() {
  const [overview, setOverview] = useState<LiveRubikOverview>({ items: [], solves: [], usedBytes: 0, maxBytes: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOverview = useCallback(async () => {
    try {
      setLoading(true);
      const data = await liveRubikRepo.getOverview();
      setOverview({ ...data, solves: data.solves ?? [] });
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load images');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const deleteEntry = async (kind: 'items' | 'solves', id: string) => {
    if (kind === 'solves') await liveRubikRepo.deleteSolve(id);
    else await liveRubikRepo.deleteSubmission(id);
    setOverview(prev => {
      const removed = [...prev.items, ...prev.solves].find(entry => entry.id === id);
      return {
        ...prev,
        items: prev.items.filter(entry => entry.id !== id),
        solves: prev.solves.filter(entry => entry.id !== id),
        usedBytes: prev.usedBytes - (removed?.size ?? 0),
      };
    });
  };

  return { ...overview, loading, error, refetch: fetchOverview, loadImage: loadLiveRubikImage, deleteEntry };
}

export function useAnalytics(pollInterval = 10000) {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSummary = useCallback(async () => {
    try {
      const data = await analyticsRepo.getSummary();
      setSummary(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load analytics summary');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSummary();
    if (pollInterval > 0) {
      const interval = setInterval(fetchSummary, pollInterval);
      return () => clearInterval(interval);
    }
  }, [fetchSummary, pollInterval]);

  return { summary, loading, error, refetch: fetchSummary };
}

