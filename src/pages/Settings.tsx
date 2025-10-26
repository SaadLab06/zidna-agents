import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Save } from "lucide-react";
import { toast } from "sonner";

const Settings = () => {
  const [loading, setLoading] = useState(false);
  const [webhooks, setWebhooks] = useState({
    createAgent: "",
    deleteAgent: "",
    splitOrders: "",
  });

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const { data, error } = await supabase
        .from("settings")
        .select("*")
        .in("key", [
          "CREATE_AGENT_WEBHOOK_URL",
          "DELETE_AGENT_WEBHOOK_URL",
          "SPLIT_ORDERS_WEBHOOK_URL",
        ]);

      if (error) throw error;

      const settingsMap = data.reduce((acc, setting) => {
        acc[setting.key] = setting.value || "";
        return acc;
      }, {} as Record<string, string>);

      setWebhooks({
        createAgent: settingsMap.CREATE_AGENT_WEBHOOK_URL || "",
        deleteAgent: settingsMap.DELETE_AGENT_WEBHOOK_URL || "",
        splitOrders: settingsMap.SPLIT_ORDERS_WEBHOOK_URL || "",
      });
    } catch (error) {
      toast.error("Failed to load settings");
    }
  };

  const handleSave = async () => {
    setLoading(true);
    
    try {
      const updates = [
        {
          key: "CREATE_AGENT_WEBHOOK_URL",
          value: webhooks.createAgent,
        },
        {
          key: "DELETE_AGENT_WEBHOOK_URL",
          value: webhooks.deleteAgent,
        },
        {
          key: "SPLIT_ORDERS_WEBHOOK_URL",
          value: webhooks.splitOrders,
        },
      ];

      for (const update of updates) {
        const { error } = await supabase
          .from("settings")
          .update({ value: update.value })
          .eq("key", update.key);

        if (error) throw error;
      }

      toast.success("Settings saved successfully");
    } catch (error) {
      toast.error("Failed to save settings");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">Configure webhook URLs and system settings</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Webhook Configuration</CardTitle>
          <CardDescription>
            Configure the webhook URLs for various automation actions
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="create-agent-webhook">Create Agent Webhook URL</Label>
            <Input
              id="create-agent-webhook"
              placeholder="https://your-webhook-url.com/create-agent"
              value={webhooks.createAgent}
              onChange={(e) => setWebhooks({ ...webhooks, createAgent: e.target.value })}
            />
            <p className="text-sm text-muted-foreground">
              This webhook is called when creating a new agent with agent name and rest day
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="delete-agent-webhook">Delete Agent Webhook URL</Label>
            <Input
              id="delete-agent-webhook"
              placeholder="https://your-webhook-url.com/delete-agent"
              value={webhooks.deleteAgent}
              onChange={(e) => setWebhooks({ ...webhooks, deleteAgent: e.target.value })}
            />
            <p className="text-sm text-muted-foreground">
              This webhook is called when deleting agents with agent ID and URL
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="split-orders-webhook">Split Orders Webhook URL</Label>
            <Input
              id="split-orders-webhook"
              placeholder="https://your-webhook-url.com/split-orders"
              value={webhooks.splitOrders}
              onChange={(e) => setWebhooks({ ...webhooks, splitOrders: e.target.value })}
            />
            <p className="text-sm text-muted-foreground">
              This webhook is called when triggering order splitting automation
            </p>
          </div>

          <Button onClick={handleSave} disabled={loading} className="w-full sm:w-auto">
            <Save className="mr-2 h-4 w-4" />
            {loading ? "Saving..." : "Save Settings"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>About Webhooks</CardTitle>
          <CardDescription>
            How webhooks work in this dashboard
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h3 className="font-medium mb-2">Create Agent</h3>
            <p className="text-sm text-muted-foreground">
              Sends POST request with JSON payload containing agent-name and rest-day fields
            </p>
          </div>
          
          <div>
            <h3 className="font-medium mb-2">Delete Agent</h3>
            <p className="text-sm text-muted-foreground">
              Sends POST request with JSON payload containing id and url fields for each selected agent
            </p>
          </div>
          
          <div>
            <h3 className="font-medium mb-2">Split Orders</h3>
            <p className="text-sm text-muted-foreground">
              Sends GET request to trigger the automation. In conditional mode, sends one request per selection.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Settings;
