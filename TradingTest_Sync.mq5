//+------------------------------------------------------------------+
//| TradingTest Sync                                                 |
//| Sends your closed trades (win or loss) and whether MetaTrader 5  |
//| is open to your TradingTest journal. It never places trades.     |
//+------------------------------------------------------------------+
#property copyright   "TradingTest"
#property version     "1.00"
#property description "Sends your closed trades and online status to your TradingTest journal. It never opens or closes trades."

input string SyncKey     = "";   // Sync key (copy it from the TradingTest journal)
input int    HistoryDays = 30;   // Past days of trades to send when it starts

string PROJECT = "tradingtest-38c4b";
string APIKEY  = "AIzaSyAw8XIKBQv0KSK0EZ-QDXpi2sEKDWiiM_E";
string HOST    = "https://firestore.googleapis.com";
string g_doc   = "";
bool   g_warned = false;
string g_last  = "Starting...";

string Esc(string s)
  {
   StringReplace(s, "\\", "\\\\");
   StringReplace(s, "\"", "\\\"");
   return s;
  }
string FS(string k, string v) { return "\"" + k + "\":{\"stringValue\":\"" + Esc(v) + "\"}"; }
string FD(string k, double v, int d) { return "\"" + k + "\":{\"doubleValue\":" + DoubleToString(v, d) + "}"; }
string FI(string k, long v) { return "\"" + k + "\":{\"integerValue\":\"" + IntegerToString(v) + "\"}"; }

long ServerOffset()
  {
   long o = (long)TimeTradeServer() - (long)TimeGMT();
   return (long)MathRound(o / 1800.0) * 1800;
  }

void Show()
  {
   Comment("TradingTest Sync\n", g_last);
  }

bool Post(string url, string body)
  {
   char data[], res[];
   string rh;
   int n = StringToCharArray(body, data, 0, WHOLE_ARRAY, CP_UTF8);
   if(n > 0) ArrayResize(data, n - 1);
   ResetLastError();
   int code = WebRequest("POST", url, "Content-Type: application/json\r\n", 8000, data, res, rh);
   if(code == -1)
     {
      int e = GetLastError();
      if(e == 4014)
        {
         g_last = "Not allowed yet: Tools > Options > Expert Advisors > tick 'Allow WebRequest' and add " + HOST;
         if(!g_warned) { Alert("TradingTest Sync: ", g_last); g_warned = true; }
        }
      else g_last = "No internet connection (error " + IntegerToString(e) + "). It will try again.";
      Show();
      return false;
     }
   if(code < 200 || code >= 300)
     {
      g_last = "The journal refused the data (HTTP " + IntegerToString(code) + "). Check the sync key.";
      Print("TradingTest Sync: ", CharArrayToString(res, 0, WHOLE_ARRAY, CP_UTF8));
      Show();
      return false;
     }
   return true;
  }

bool Commit(string writes)
  {
   if(writes == "") return true;
   string url = HOST + "/v1/projects/" + PROJECT + "/databases/(default)/documents:commit?key=" + APIKEY;
   return Post(url, "{\"writes\":[" + writes + "]}");
  }

string Write(string path, string fields)
  {
   return "{\"update\":{\"name\":\"" + g_doc + path + "\",\"fields\":{" + fields + "}}}";
  }

bool Status(string state)
  {
   string f = FS("state", state) + "," + FI("t", (long)TimeGMT()) + "," +
              FS("login", IntegerToString(AccountInfoInteger(ACCOUNT_LOGIN))) + "," +
              FS("server", AccountInfoString(ACCOUNT_SERVER)) + "," +
              FS("cur", AccountInfoString(ACCOUNT_CURRENCY)) + "," +
              FD("bal", AccountInfoDouble(ACCOUNT_BALANCE), 2) + "," +
              FD("eq", AccountInfoDouble(ACCOUNT_EQUITY), 2);
   bool ok = Commit(Write("", f));
   if(ok) { g_last = "Connected to your journal  (" + TimeToString(TimeLocal(), TIME_MINUTES) + ")"; Show(); }
   return ok;
  }

// One closed trade (or part of one) as a write for the journal
string DealWrite(ulong d)
  {
   if(!HistoryDealSelect(d)) return "";
   long entry = HistoryDealGetInteger(d, DEAL_ENTRY);
   if(entry != DEAL_ENTRY_OUT && entry != DEAL_ENTRY_INOUT && entry != DEAL_ENTRY_OUT_BY) return "";
   long type = HistoryDealGetInteger(d, DEAL_TYPE);
   if(type != DEAL_TYPE_BUY && type != DEAL_TYPE_SELL) return "";
   string sym   = HistoryDealGetString(d, DEAL_SYMBOL);
   double vol   = HistoryDealGetDouble(d, DEAL_VOLUME);
   double cp    = HistoryDealGetDouble(d, DEAL_PRICE);
   double sl    = HistoryDealGetDouble(d, DEAL_SL);
   double pnl   = HistoryDealGetDouble(d, DEAL_PROFIT) + HistoryDealGetDouble(d, DEAL_SWAP) + HistoryDealGetDouble(d, DEAL_COMMISSION);
   long   ct    = (long)HistoryDealGetInteger(d, DEAL_TIME);
   long   pos   = HistoryDealGetInteger(d, DEAL_POSITION_ID);
   int    dg    = (int)SymbolInfoInteger(sym, SYMBOL_DIGITS);
   if(dg <= 0) dg = 5;
   double op = 0; long ot = 0;
   if(HistorySelectByPosition(pos))
     {
      for(int i = 0; i < HistoryDealsTotal(); i++)
        {
         ulong e = HistoryDealGetTicket(i);
         if(HistoryDealGetInteger(e, DEAL_ENTRY) == DEAL_ENTRY_IN)
           {
            op = HistoryDealGetDouble(e, DEAL_PRICE);
            ot = (long)HistoryDealGetInteger(e, DEAL_TIME);
            double ev = HistoryDealGetDouble(e, DEAL_VOLUME);
            if(ev > 0) pnl += HistoryDealGetDouble(e, DEAL_COMMISSION) * MathMin(1.0, vol / ev);
            break;
           }
        }
     }
   long off = ServerOffset();
   string side = (type == DEAL_TYPE_SELL) ? "Long" : "Short";   // a sell closes a buy
   string f = FS("tk", IntegerToString((long)d)) + "," + FS("sym", sym) + "," + FS("side", side) + "," +
              FD("vol", vol, 2) + "," + FD("op", op, dg) + "," + FD("cp", cp, dg) + "," + FD("sl", sl, dg) + "," +
              FI("ot", ot > 0 ? ot - off : 0) + "," + FI("ct", ct - off) + "," + FD("pnl", pnl, 2) + "," +
              FS("login", IntegerToString(AccountInfoInteger(ACCOUNT_LOGIN))) + "," + FS("cur", AccountInfoString(ACCOUNT_CURRENCY));
   return Write("/deals/" + IntegerToString((long)d), f);
  }

void SendHistory()
  {
   datetime to = TimeCurrent() + 86400, from = TimeCurrent() - (long)MathMax(1, HistoryDays) * 86400;
   if(!HistorySelect(from, to)) return;
   ulong list[];
   int n = HistoryDealsTotal();
   ArrayResize(list, n);
   for(int i = 0; i < n; i++) list[i] = HistoryDealGetTicket(i);
   string batch = ""; int k = 0, sent = 0;
   for(int i = 0; i < n; i++)
     {
      string w = DealWrite(list[i]);
      if(w == "") continue;
      batch += (k ? "," : "") + w; k++;
      if(k >= 100) { if(!Commit(batch)) return; sent += k; batch = ""; k = 0; }
     }
   if(k > 0 && Commit(batch)) sent += k;
   if(sent > 0) Print("TradingTest Sync: sent ", sent, " closed trades to the journal.");
  }

int OnInit()
  {
   string key = SyncKey;
   StringTrimLeft(key); StringTrimRight(key);
   if(StringLen(key) < 24)
     {
      Alert("TradingTest Sync: paste your sync key from the TradingTest journal (Inputs tab).");
      return INIT_PARAMETERS_INCORRECT;
     }
   g_doc = "projects/" + PROJECT + "/databases/(default)/documents/mt5/" + key;
   if(Status("online")) SendHistory();
   EventSetTimer(60);
   return INIT_SUCCEEDED;
  }

void OnDeinit(const int reason)
  {
   EventKillTimer();
   Status("offline");
   Comment("");
  }

void OnTimer()
  {
   Status("online");
  }

void OnTradeTransaction(const MqlTradeTransaction &trans, const MqlTradeRequest &request, const MqlTradeResult &result)
  {
   if(trans.type != TRADE_TRANSACTION_DEAL_ADD) return;
   string w = DealWrite(trans.deal);
   if(w != "" && Commit(w)) { g_last = "Trade sent to your journal  (" + TimeToString(TimeLocal(), TIME_MINUTES) + ")"; Show(); }
  }
