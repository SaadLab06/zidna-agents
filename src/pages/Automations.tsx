import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Play, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";

type Agent = Tables<"agents">;
type SourceSheet = Tables<"sources_sheets">;

const Automations = () => {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [sheets, setSheets] = useState<SourceSheet[]>([]);
  const [selectedAgents, setSelectedAgents] = useState<number[]>([]);
  const [selectedSheets, setSelectedSheets] = useState<string[]>([]);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [splitType, setSplitType] = useState<"simple" | "conditional">("simple");

  useEffect(() => {
    fetchData();
    
    const agentsChannel = supabase
      .channel('agents-automations-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'agents' }, () => {
        fetchData();
      })
      .subscribe();

    const sheetsChannel = supabase
      .channel('sheets-automations-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sources_sheets' }, () => {
        fetchData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(agentsChannel);
      supabase.removeChannel(sheetsChannel);
    };
  }, []);

  const fetchData = async () => {
    const { data: agentsData } = await supabase
      .from("agents")
      .select("*")
      .order("id", { ascending: true });
    
    const { data: sheetsData } = await supabase
      .from("sources_sheets")
      .select("*")
      .order("created_at", { ascending: false });

    const { data: webhookData } = await supabase
      .from("settings")
      .select("value")
      .eq("key", "SPLIT_ORDERS_WEBHOOK_URL")
      .single();

    if (agentsData) setAgents(agentsData);
    if (sheetsData) setSheets(sheetsData);
    if (webhookData) setWebhookUrl(webhookData.value || "");
  };

  const handleSplitOrders = async () => {
    setLoading(true);
    
    try {
      if (splitType === "simple") {
        // Simple split - single GET request
        await fetch(webhookUrl, {
          method: "GET",
          mode: "no-cors",
        });
        toast.success("Split orders automation triggered");
      } else {
        // Conditional split - multiple GET requests based on selection
        const selections = [
          ...selectedAgents.map(id => ({ type: 'agent', id })),
          ...selectedSheets.map(id => ({ type: 'sheet', id }))
        ];

        if (selections.length === 0) {
          toast.error("Please select at least one agent or sheet");
          return;
        }

        for (const selection of selections) {
          await fetch(webhookUrl, {
            method: "GET",
            mode: "no-cors",
          });
        }
        
        toast.success(`Triggered automation for ${selections.length} selection(s)`);
        setSelectedAgents([]);
        setSelectedSheets([]);
      }
    } catch (error) {
      toast.error("Failed to trigger automation");
    } finally {
      setLoading(false);
      setConfirmDialogOpen(false);
    }
  };

  const toggleAgentSelection = (id: number) => {
    setSelectedAgents(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const toggleSheetSelection = (id: string) => {
    setSelectedSheets(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Automations</h1>
          <p className="text-muted-foreground">Trigger order processing automations</p>
        </div>
        <Button
          variant="outline"
          onClick={fetchData}
          disabled={loading}
        >
          <RefreshCw className="mr-2 h-4 w-4" />
          Refresh
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Simple Split Orders */}
        <Card>
          <CardHeader>
            <CardTitle>Split Orders</CardTitle>
            <CardDescription>
              Trigger the order splitting automation for all active agents
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              className="w-full"
              onClick={() => {
                setSplitType("simple");
                setConfirmDialogOpen(true);
              }}
              disabled={loading}
            >
              <Play className="mr-2 h-4 w-4" />
              Run Split Orders
            </Button>
          </CardContent>
        </Card>

        {/* Conditional Split */}
        <Card>
          <CardHeader>
            <CardTitle>Conditional Split</CardTitle>
            <CardDescription>
              Trigger automation for specific agents or sheets
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              className="w-full"
              variant="secondary"
              onClick={() => {
                setSplitType("conditional");
                setConfirmDialogOpen(true);
              }}
              disabled={loading}
            >
              <Play className="mr-2 h-4 w-4" />
              Configure & Run
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Conditional Split Selection */}
      {splitType === "conditional" && (
        <div className="grid gap-6 md:grid-cols-2">
          {/* Agents Selection */}
          <Card>
            <CardHeader>
              <CardTitle>Select Agents</CardTitle>
              <CardDescription>
                Choose which agents to include in the automation
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {agents.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No agents available</p>
                ) : (
                  agents.map((agent) => (
                    <div key={agent.id} className="flex items-center space-x-2">
                      <Checkbox
                        id={`agent-${agent.id}`}
                        checked={selectedAgents.includes(agent.id)}
                        onCheckedChange={() => toggleAgentSelection(agent.id)}
                      />
                      <Label
                        htmlFor={`agent-${agent.id}`}
                        className="text-sm font-normal cursor-pointer"
                      >
                        {agent.agent || `Agent ${agent.id}`}
                        {agent.status === "Active" && (
                          <span className="ml-2 text-xs text-primary">(Active)</span>
                        )}
                      </Label>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          {/* Sheets Selection */}
          <Card>
            <CardHeader>
              <CardTitle>Select Source Sheets</CardTitle>
              <CardDescription>
                Choose which sheets to include in the automation
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {sheets.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No sheets available</p>
                ) : (
                  sheets.map((sheet) => (
                    <div key={sheet.source_id} className="flex items-center space-x-2">
                      <Checkbox
                        id={`sheet-${sheet.source_id}`}
                        checked={selectedSheets.includes(sheet.source_id)}
                        onCheckedChange={() => toggleSheetSelection(sheet.source_id)}
                      />
                      <Label
                        htmlFor={`sheet-${sheet.source_id}`}
                        className="text-sm font-normal cursor-pointer"
                      >
                        {sheet.store_name || sheet.source_id.slice(0, 8)}
                        {sheet.status === "Active" && (
                          <span className="ml-2 text-xs text-primary">(Active)</span>
                        )}
                      </Label>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <AlertDialog open={confirmDialogOpen} onOpenChange={setConfirmDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Automation</AlertDialogTitle>
            <AlertDialogDescription>
              {splitType === "simple" ? (
                <>
                  This will trigger the split orders automation for all active agents.
                  The webhook will be called once.
                </>
              ) : (
                <>
                  This will trigger the automation for{" "}
                  <strong>
                    {selectedAgents.length} agent(s) and {selectedSheets.length} sheet(s)
                  </strong>.
                  The webhook will be called {selectedAgents.length + selectedSheets.length} time(s).
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleSplitOrders}>
              Trigger Automation
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Automations;
