import axios from "axios";


// Helper to poll Leonardo.ai generation job until it's complete and return the generated image URL.
export const  pollLeonardoJob = async (generationId: string, apiKey: string): Promise<string> => { 
    const maxRetries = 20;
    const retryDelay = 5000; // 5 seconds

    for (let i = 0; i < maxRetries; i++) {
        try {
            const response = await axios.get(`https://cloud.leonardo.ai/api/rest/v1/generations/${generationId}`, { headers: { accept: "application/json", Authorization: `Bearer ${apiKey}` } });
            
            const generation = response.data.generations_by_pk;
            if (generation.status === "COMPLETE") {
                if(generation.generated_images && generation.generated_images.length > 0) {
                    return generation.generated_images[0].url;
                }
                throw new Error("Generation completed but no images found.");
            }
            if(generation.status === "FAILED") {
                throw new Error("Leonardo.ai generation failed.");
            }
            
        } catch (err: any) {
            console.error("Polling error:", err?.response?.data || err.message);
            
        }
        await new Promise(resolve => setTimeout(resolve, retryDelay));
    }
    throw new Error("Leonardo.ai generation timed out after multiple attempts.");
    }
